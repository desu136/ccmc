import {
  adjustTransactionSchema,
  balanceOperationSchema,
  studentIdSchema,
  transactionFilterSchema,
  type BalanceMutationResultDto,
  type BalanceTransactionDto,
  type PaginatedResponse,
  type StudentBalanceDto,
} from "@cafeteria/contracts";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import { ForbiddenError, ValidationError } from "../../lib/errors.js";
import { parsePositiveMoney, toMoneyString } from "../../lib/money.js";
import { hasPermission } from "../../lib/permissions.js";
import { getUtcBoundsForDateRange } from "../../lib/time.js";
import { formatStudentNumber, parseStudentNumberQuery } from "../students/format.js";
import { findStudentDetailInCafeteria } from "../students/repository.js";
import { toTransactionDto } from "./mapper.js";
import {
  executeAdjustmentInTransaction,
  executeCreditInTransaction,
  executeDebitInTransaction,
  findStudentBalanceInCafeteria,
  listTransactionsInCafeteria,
} from "./repository.js";

/** Credits (adds money to) an active student's balance atomically. */
export async function addStudentBalance(
  client: PrismaClient,
  ctx: AuthContext,
  input: { studentId: string; amount: string; description?: string },
): Promise<BalanceMutationResultDto> {
  if (!hasPermission(ctx.role, "balance:credit")) {
    throw new ForbiddenError();
  }

  const parsed = balanceOperationSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid credit input.");
  }

  const normalizedAmount = toMoneyString(parsePositiveMoney(parsed.data.amount));
  const result = await executeCreditInTransaction(client, ctx, {
    studentId: parsed.data.studentId,
    amount: normalizedAmount,
    description: parsed.data.description,
  });

  return {
    transaction: toTransactionDto(result.transaction, ctx.cafeteria.currencyCode),
    newBalance: result.newBalance,
    currencyCode: ctx.cafeteria.currencyCode,
  };
}

/** Deducts an amount from an active student's balance atomically, rejecting overdrafts. */
export async function deductStudentBalance(
  client: PrismaClient,
  ctx: AuthContext,
  input: { studentId: string; amount: string; description?: string },
): Promise<BalanceMutationResultDto> {
  if (!hasPermission(ctx.role, "balance:debit")) {
    throw new ForbiddenError();
  }

  const parsed = balanceOperationSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid deduction input.");
  }

  const normalizedAmount = toMoneyString(parsePositiveMoney(parsed.data.amount));
  const result = await executeDebitInTransaction(client, ctx, {
    studentId: parsed.data.studentId,
    amount: normalizedAmount,
    description: parsed.data.description,
  });

  return {
    transaction: toTransactionDto(result.transaction, ctx.cafeteria.currencyCode),
    newBalance: result.newBalance,
    currencyCode: ctx.cafeteria.currencyCode,
  };
}

/** Records an append-only offsetting adjustment for an existing transaction with a recorded reason. */
export async function adjustBalanceTransaction(
  client: PrismaClient,
  ctx: AuthContext,
  input: { transactionId: string; reason: string },
): Promise<BalanceMutationResultDto> {
  if (!hasPermission(ctx.role, "balance:credit") || !hasPermission(ctx.role, "balance:debit")) {
    throw new ForbiddenError();
  }

  const parsed = adjustTransactionSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid adjustment input.");
  }

  const result = await executeAdjustmentInTransaction(client, ctx, parsed.data);
  return {
    transaction: toTransactionDto(result.transaction, ctx.cafeteria.currencyCode),
    newBalance: result.newBalance,
    currencyCode: ctx.cafeteria.currencyCode,
  };
}

/** Returns a student's current balance inside the authenticated cafeteria. */
export async function getStudentBalance(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
): Promise<StudentBalanceDto> {
  if (!hasPermission(ctx.role, "balance:read")) {
    throw new ForbiddenError();
  }

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const row = await findStudentBalanceInCafeteria(client, ctx, parsedId.data);
  return {
    studentId: row.id,
    studentNumber: formatStudentNumber(row.studentNumber),
    fullName: row.fullName,
    balance: toMoneyString(row.balance),
    currencyCode: ctx.cafeteria.currencyCode,
    status: row.status,
  };
}

/** Lists a specific student's complete balance transaction history. */
export async function listStudentTransactions(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
  rawQuery?: {
    type?: unknown;
    fromDate?: unknown;
    toDate?: unknown;
    page?: unknown;
    pageSize?: unknown;
  },
): Promise<PaginatedResponse<BalanceTransactionDto>> {
  if (!hasPermission(ctx.role, "transactions:read")) {
    throw new ForbiddenError();
  }

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  await findStudentDetailInCafeteria(client, ctx, parsedId.data);

  return listBalanceTransactions(client, ctx, {
    ...rawQuery,
    studentId: parsedId.data,
  });
}

/** Lists all balance transactions in the cafeteria with optional filters and pagination. */
export async function listBalanceTransactions(
  client: PrismaClient,
  ctx: AuthContext,
  rawQuery?: {
    type?: unknown;
    studentId?: unknown;
    q?: unknown;
    fromDate?: unknown;
    toDate?: unknown;
    page?: unknown;
    pageSize?: unknown;
  },
): Promise<PaginatedResponse<BalanceTransactionDto>> {
  if (!hasPermission(ctx.role, "transactions:read")) {
    throw new ForbiddenError();
  }

  const parsed = transactionFilterSchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid transaction filters.");
  }

  const { type, studentId, q, fromDate, toDate, page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;
  const parsedStudentNumber = q ? parseStudentNumberQuery(q) : null;
  const createdAtBounds =
    fromDate || toDate
      ? getUtcBoundsForDateRange(ctx.cafeteria.timezone, fromDate, toDate)
      : undefined;

  const { items, total } = await listTransactionsInCafeteria(client, ctx, {
    type: type === "ALL" ? undefined : type,
    studentId,
    query: q,
    parsedStudentNumber,
    createdAtBounds,
    limit: pageSize,
    offset,
  });

  return {
    items: items.map((row) => toTransactionDto(row, ctx.cafeteria.currencyCode)),
    total,
    page,
    pageSize,
    hasMore: offset + items.length < total,
  };
}
