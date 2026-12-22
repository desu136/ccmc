import type { BalanceTransactionType, StudentStatus } from "@cafeteria/contracts";
import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import { ConflictError, NotFoundError, ValidationError } from "../../lib/errors.js";
import { addMoney, formatMoney, toMoneyString, type MoneyInput } from "../../lib/money.js";
import { assertTenantRecord, scopeWhereByCafeteria } from "../../lib/tenant.js";

interface LockedStudentRow {
  id: string;
  cafeteria_id: string;
  student_number: bigint;
  full_name: string;
  balance: MoneyInput;
  status: StudentStatus;
}

export interface TransactionRowWithRelations {
  id: string;
  studentId: string;
  type: BalanceTransactionType;
  amount: MoneyInput;
  description: string | null;
  createdAt: Date;
  student: {
    id: string;
    studentNumber: bigint;
    fullName: string;
    status: StudentStatus;
  };
  createdBy: {
    id: string;
    fullName: string;
  };
}

const TRANSACTION_INCLUDE = {
  student: {
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      status: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
} as const;

async function lockStudentRow(
  tx: Prisma.TransactionClient,
  cafeteriaId: string,
  studentId: string,
): Promise<LockedStudentRow> {
  const rows = await tx.$queryRaw<LockedStudentRow[]>`
    SELECT id, cafeteria_id, student_number, full_name, balance, status
    FROM students
    WHERE id = ${studentId}::uuid
      AND cafeteria_id = ${cafeteriaId}::uuid
    FOR UPDATE
  `;
  const row = rows[0];
  if (!row) {
    throw new NotFoundError("Student not found.");
  }
  return row;
}

/**
 * Atomically credits a student's balance and inserts a `CREDIT` ledger row
 * within a single PostgreSQL transaction using `FOR UPDATE` row locking.
 */
export async function executeCreditInTransaction(
  client: PrismaClient,
  ctx: AuthContext,
  input: { studentId: string; amount: string; description: string | null },
) {
  return client.$transaction(async (tx) => {
    const student = await lockStudentRow(tx, ctx.cafeteria.id, input.studentId);
    if (student.status !== "ACTIVE") {
      throw new ConflictError(
        "Cannot add balance to an inactive student. Reactivate the student first.",
      );
    }

    try {
      addMoney(student.balance.toString(), input.amount);
    } catch {
      throw new ValidationError("Resulting balance exceeds maximum supported amount.");
    }

    const updatedRows = await tx.$queryRaw<Array<{ balance: MoneyInput }>>`
      UPDATE students
      SET balance = balance + ${input.amount}::numeric(12,2),
          updated_at = NOW()
      WHERE id = ${student.id}::uuid
        AND cafeteria_id = ${ctx.cafeteria.id}::uuid
      RETURNING balance
    `;

    const newBalance = updatedRows[0]?.balance;
    if (!newBalance) {
      throw new NotFoundError("Student not found.");
    }

    const createdTx = await tx.balanceTransaction.create({
      data: {
        cafeteriaId: ctx.cafeteria.id,
        studentId: student.id,
        createdById: ctx.user.id,
        type: "CREDIT",
        amount: input.amount,
        description: input.description,
      },
      include: TRANSACTION_INCLUDE,
    });

    return {
      transaction: createdTx,
      newBalance: toMoneyString(newBalance),
    };
  });
}

/**
 * Atomically deducts a student's balance and inserts a `DEBIT` ledger row.
 * Prevents negative balances under concurrent requests via both `FOR UPDATE`
 * locking and an atomic `WHERE balance >= amount` conditional SQL update.
 */
export async function executeDebitInTransaction(
  client: PrismaClient,
  ctx: AuthContext,
  input: { studentId: string; amount: string; description: string | null },
) {
  return client.$transaction(async (tx) => {
    const student = await lockStudentRow(tx, ctx.cafeteria.id, input.studentId);
    if (student.status !== "ACTIVE") {
      throw new ConflictError(
        "Cannot deduct balance from an inactive student. Reactivate the student first.",
      );
    }

    const updatedRows = await tx.$queryRaw<Array<{ balance: MoneyInput }>>`
      UPDATE students
      SET balance = balance - ${input.amount}::numeric(12,2),
          updated_at = NOW()
      WHERE id = ${student.id}::uuid
        AND cafeteria_id = ${ctx.cafeteria.id}::uuid
        AND status = 'ACTIVE'::"StudentStatus"
        AND balance >= ${input.amount}::numeric(12,2)
      RETURNING balance
    `;

    const newBalance = updatedRows[0]?.balance;
    if (!newBalance) {
      throw new ConflictError(
        `Insufficient balance. Available balance is ${formatMoney(student.balance, ctx.cafeteria.currencyCode)}.`,
      );
    }

    const createdTx = await tx.balanceTransaction.create({
      data: {
        cafeteriaId: ctx.cafeteria.id,
        studentId: student.id,
        createdById: ctx.user.id,
        type: "DEBIT",
        amount: input.amount,
        description: input.description,
      },
      include: TRANSACTION_INCLUDE,
    });

    return {
      transaction: createdTx,
      newBalance: toMoneyString(newBalance),
    };
  });
}

/**
 * Records an append-only offsetting adjustment (`DEBIT` for a `CREDIT`, or `CREDIT`
 * for a `DEBIT`) without ever modifying or deleting historical ledger rows.
 */
export async function executeAdjustmentInTransaction(
  client: PrismaClient,
  ctx: AuthContext,
  input: { transactionId: string; reason: string },
) {
  return client.$transaction(async (tx) => {
    const original = await tx.balanceTransaction.findFirst({
      where: scopeWhereByCafeteria(ctx, { id: input.transactionId }),
      select: {
        id: true,
        studentId: true,
        type: true,
        amount: true,
      },
    });

    const verifiedOriginal = assertTenantRecord(original);
    const student = await lockStudentRow(tx, ctx.cafeteria.id, verifiedOriginal.studentId);
    if (student.status !== "ACTIVE") {
      throw new ConflictError(
        "Cannot adjust balance for an inactive student. Reactivate the student first.",
      );
    }

    const amountStr = toMoneyString(verifiedOriginal.amount);
    const offsettingType: BalanceTransactionType =
      verifiedOriginal.type === "CREDIT" ? "DEBIT" : "CREDIT";

    let newBalance: MoneyInput | undefined;

    if (offsettingType === "DEBIT") {
      const updatedRows = await tx.$queryRaw<Array<{ balance: MoneyInput }>>`
        UPDATE students
        SET balance = balance - ${amountStr}::numeric(12,2),
            updated_at = NOW()
        WHERE id = ${student.id}::uuid
          AND cafeteria_id = ${ctx.cafeteria.id}::uuid
          AND status = 'ACTIVE'::"StudentStatus"
          AND balance >= ${amountStr}::numeric(12,2)
        RETURNING balance
      `;
      newBalance = updatedRows[0]?.balance;
      if (!newBalance) {
        throw new ConflictError(
          `Cannot reverse this credit because current balance (${formatMoney(student.balance, ctx.cafeteria.currencyCode)}) is less than ${formatMoney(amountStr, ctx.cafeteria.currencyCode)}.`,
        );
      }
    } else {
      try {
        addMoney(student.balance.toString(), amountStr);
      } catch {
        throw new ValidationError("Resulting balance exceeds maximum supported amount.");
      }
      const updatedRows = await tx.$queryRaw<Array<{ balance: MoneyInput }>>`
        UPDATE students
        SET balance = balance + ${amountStr}::numeric(12,2),
            updated_at = NOW()
        WHERE id = ${student.id}::uuid
          AND cafeteria_id = ${ctx.cafeteria.id}::uuid
        RETURNING balance
      `;
      newBalance = updatedRows[0]?.balance;
    }

    if (!newBalance) {
      throw new NotFoundError("Student not found.");
    }

    const description = `Adjustment (${verifiedOriginal.type} #${verifiedOriginal.id.slice(0, 8)}): ${input.reason}`;
    const createdTx = await tx.balanceTransaction.create({
      data: {
        cafeteriaId: ctx.cafeteria.id,
        studentId: student.id,
        createdById: ctx.user.id,
        type: offsettingType,
        amount: amountStr,
        description,
      },
      include: TRANSACTION_INCLUDE,
    });

    return {
      transaction: createdTx,
      newBalance: toMoneyString(newBalance),
    };
  });
}

/** Fetches a student's current balance inside the caller's cafeteria. */
export async function findStudentBalanceInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
) {
  const student = await client.student.findFirst({
    where: scopeWhereByCafeteria(ctx, { id: studentId }),
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      balance: true,
      status: true,
    },
  });
  return assertTenantRecord(student);
}

/** Lists cafeteria-scoped balance transactions with type, student, search, and date range filters. */
export async function listTransactionsInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  options: {
    type?: BalanceTransactionType;
    studentId?: string;
    query?: string;
    parsedStudentNumber?: bigint | null;
    createdAtBounds?: { gte?: Date; lt?: Date };
    limit: number;
    offset: number;
  },
) {
  const where: Prisma.BalanceTransactionWhereInput = {
    cafeteriaId: ctx.cafeteria.id,
    ...(options.type ? { type: options.type } : {}),
    ...(options.studentId ? { studentId: options.studentId } : {}),
    ...(options.createdAtBounds?.gte || options.createdAtBounds?.lt
      ? { createdAt: options.createdAtBounds }
      : {}),
  };

  if (options.query && options.query.length > 0) {
    const orFilters: Prisma.BalanceTransactionWhereInput[] = [
      { description: { contains: options.query, mode: "insensitive" } },
      { student: { fullName: { contains: options.query, mode: "insensitive" } } },
    ];
    if (options.parsedStudentNumber !== null && options.parsedStudentNumber !== undefined) {
      orFilters.push({ student: { studentNumber: options.parsedStudentNumber } });
    }
    where.OR = orFilters;
  }

  const [items, total] = await Promise.all([
    client.balanceTransaction.findMany({
      where,
      include: TRANSACTION_INCLUDE,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: options.limit,
      skip: options.offset,
    }),
    client.balanceTransaction.count({ where }),
  ]);

  return { items, total };
}
