import type {
  ContractStatus,
  MealTypeCode,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  StudentStatus,
} from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  addMoney,
  isMoneyGreaterThanOrEqual,
  parsePositiveMoney,
  subtractMoney,
  sumMoney,
  toDecimal,
  toMoneyString,
} from "@/lib/money";
import { hasPermission } from "@/lib/permissions";
import { formatDateOnly, getServiceDateString } from "@/lib/time";
import { formatStudentNumber } from "@/features/students/format";
import {
  createDraftContractInCafeteria,
  findContractDetailInCafeteria,
  listActiveMealTypes,
  listContractsInCafeteria,
  updateContractStatusInCafeteria,
} from "@/features/contracts/repository";
import {
  canTransitionContractStatus,
  isContractExpired,
  parseDateOnly,
} from "@/features/contracts/rules";
import {
  contractIdSchema,
  contractInputSchema,
  updateDraftContractSchema,
} from "@/features/contracts/schema";

export interface ContractMealDto {
  id: number;
  code: MealTypeCode;
  name: string;
}

export interface ContractPaymentSummaryDto {
  id: string;
  amount: string;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  paidAt: Date | null;
  createdAt: Date;
  refundReason: string | null;
}

export interface ContractDetailDto {
  id: string;
  studentId: string;
  studentNumber: string;
  studentName: string;
  studentStatus: StudentStatus;
  startDate: string;
  endDate: string;
  totalAmount: string;
  confirmedTotal: string;
  pendingTotal: string;
  remainingBalance: string;
  isFullyPaid: boolean;
  status: ContractStatus;
  isExpired: boolean;
  currencyCode: string;
  meals: ContractMealDto[];
  payments: ContractPaymentSummaryDto[];
  createdAt: Date;
  updatedAt: Date;
}

function assertContractReadPermission(ctx: AuthContext): void {
  if (!hasPermission(ctx.role, "contracts:read")) {
    throw new ForbiddenError();
  }
}

function assertContractWritePermission(ctx: AuthContext): void {
  if (!hasPermission(ctx.role, "contracts:write")) {
    throw new ForbiddenError();
  }
}

function isOverlapExclusionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string; cause?: { code?: string } };
  const pgCode = err.code ?? err.cause?.code;
  if (pgCode === "23P01" || pgCode === "P2004") {
    return true;
  }
  return typeof err.message === "string" && err.message.includes("contracts_no_overlapping_active");
}

function toContractDetailDto(
  row: Awaited<ReturnType<typeof findContractDetailInCafeteria>>,
  ctx: AuthContext,
  now: Date,
): ContractDetailDto {
  const serviceDate = getServiceDateString(ctx.cafeteria.timezone, now);
  const startDate = formatDateOnly(row.startDate);
  const endDate = formatDateOnly(row.endDate);

  const confirmedAmounts = row.payments
    .filter((p) => p.status === "CONFIRMED")
    .map((p) => p.amount);
  const pendingAmounts = row.payments.filter((p) => p.status === "PENDING").map((p) => p.amount);

  const totalDecimal = toDecimal(row.totalAmount);
  const confirmedDecimal = sumMoney(confirmedAmounts);
  const pendingDecimal = sumMoney(pendingAmounts);
  const rawRemaining = subtractMoney(totalDecimal, confirmedDecimal);
  const remainingDecimal = rawRemaining.isNegative() ? toDecimal("0.00") : rawRemaining;

  return {
    id: row.id,
    studentId: row.studentId,
    studentNumber: formatStudentNumber(row.student.studentNumber),
    studentName: row.student.fullName,
    studentStatus: row.student.status,
    startDate,
    endDate,
    totalAmount: toMoneyString(totalDecimal),
    confirmedTotal: toMoneyString(confirmedDecimal),
    pendingTotal: toMoneyString(pendingDecimal),
    remainingBalance: toMoneyString(remainingDecimal),
    isFullyPaid: isMoneyGreaterThanOrEqual(confirmedDecimal, totalDecimal),
    status: row.status,
    isExpired: isContractExpired(row.status, endDate, serviceDate),
    currencyCode: ctx.cafeteria.currencyCode,
    meals: row.meals.map((m) => ({
      id: m.mealType.id,
      code: m.mealType.code,
      name: m.mealType.name,
    })),
    payments: row.payments.map((p) => ({
      id: p.id,
      amount: toMoneyString(p.amount),
      method: p.method,
      status: p.status,
      reference: p.reference,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
      refundReason: p.refundReason,
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function validateMealTypeIds(client: PrismaClient, mealTypeIds: number[]): Promise<void> {
  if (mealTypeIds.length === 0) return;
  const activeTypes = await listActiveMealTypes(client);
  const activeSet = new Set(activeTypes.map((m) => m.id));
  for (const id of mealTypeIds) {
    if (!activeSet.has(id)) {
      throw new ValidationError("Selected meal type is invalid or inactive.");
    }
  }
}

export async function listMealTypesForContracts(
  client: PrismaClient,
  ctx: AuthContext,
): Promise<ContractMealDto[]> {
  assertContractReadPermission(ctx);
  const rows = await listActiveMealTypes(client);
  return rows.map((r) => ({ id: r.id, code: r.code, name: r.name }));
}

export async function listContracts(
  client: PrismaClient,
  ctx: AuthContext,
  options: { studentId?: string; page?: number; pageSize?: number } = {},
  now: Date = new Date(),
): Promise<{ items: ContractDetailDto[]; total: number; page: number; pageSize: number }> {
  assertContractReadPermission(ctx);

  const pageSize = Math.min(Math.max(options.pageSize ?? 25, 1), 100);
  const page = Math.max(options.page ?? 1, 1);
  const offset = (page - 1) * pageSize;

  const { items, total } = await listContractsInCafeteria(client, ctx, {
    studentId: options.studentId,
    limit: pageSize,
    offset,
  });

  return {
    items: items.map((row) => toContractDetailDto(row, ctx, now)),
    total,
    page,
    pageSize,
  };
}

export async function getContractDetail(
  client: PrismaClient,
  ctx: AuthContext,
  contractId: string,
  now: Date = new Date(),
): Promise<ContractDetailDto> {
  assertContractReadPermission(ctx);

  const parsedId = contractIdSchema.safeParse(contractId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid contract ID.");
  }

  const row = await findContractDetailInCafeteria(client, ctx, parsedId.data);
  return toContractDetailDto(row, ctx, now);
}

/** Creates a new contract in DRAFT status for a student in the authenticated cafeteria. */
export async function createDraftContract(
  client: PrismaClient,
  ctx: AuthContext,
  input: {
    studentId: string;
    startDate: string;
    endDate: string;
    totalAmount: string;
    mealTypeIds: number[];
  },
  now: Date = new Date(),
): Promise<ContractDetailDto> {
  assertContractWritePermission(ctx);

  const parsed = contractInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid contract details.");
  }

  await validateMealTypeIds(client, parsed.data.mealTypeIds);
  const totalAmount = toMoneyString(parsePositiveMoney(parsed.data.totalAmount));

  const created = await createDraftContractInCafeteria(client, ctx, {
    studentId: parsed.data.studentId,
    startDate: parseDateOnly(parsed.data.startDate),
    endDate: parseDateOnly(parsed.data.endDate),
    totalAmount,
    mealTypeIds: parsed.data.mealTypeIds,
  });

  return toContractDetailDto(created, ctx, now);
}

/** Edits dates, totalAmount, and meal types while a contract is in DRAFT (IMPL-05). */
export async function editDraftContract(
  client: PrismaClient,
  ctx: AuthContext,
  contractId: string,
  input: {
    startDate: string;
    endDate: string;
    totalAmount: string;
    mealTypeIds: number[];
  },
  now: Date = new Date(),
): Promise<ContractDetailDto> {
  assertContractWritePermission(ctx);

  const parsedId = contractIdSchema.safeParse(contractId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid contract ID.");
  }

  const parsed = updateDraftContractSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid contract details.");
  }

  await validateMealTypeIds(client, parsed.data.mealTypeIds);
  const newAmount = parsePositiveMoney(parsed.data.totalAmount);

  await client.$transaction(async (tx) => {
    const existing = await tx.contract.findFirst({
      where: { id: parsedId.data, cafeteriaId: ctx.cafeteria.id },
      include: { payments: { select: { amount: true, status: true } } },
    });

    if (!existing) {
      throw new NotFoundError();
    }

    if (existing.status !== "DRAFT") {
      throw new ConflictError("Only draft contracts can be edited.");
    }

    const committedPayments = existing.payments
      .filter((p) => p.status === "CONFIRMED" || p.status === "PENDING")
      .map((p) => p.amount);
    const committedTotal = addMoney(sumMoney(committedPayments), "0.00");

    if (!isMoneyGreaterThanOrEqual(newAmount, committedTotal)) {
      throw new ValidationError(
        `Draft total cannot be less than confirmed plus pending payments (${toMoneyString(committedTotal)}).`,
      );
    }

    await tx.contract.update({
      where: { id: existing.id },
      data: {
        startDate: parseDateOnly(parsed.data.startDate),
        endDate: parseDateOnly(parsed.data.endDate),
        totalAmount: toMoneyString(newAmount),
      },
    });

    await tx.contractMeal.deleteMany({
      where: { contractId: existing.id },
    });

    if (parsed.data.mealTypeIds.length > 0) {
      await tx.contractMeal.createMany({
        data: parsed.data.mealTypeIds.map((mealTypeId) => ({
          contractId: existing.id,
          mealTypeId,
        })),
      });
    }
  });

  const updated = await findContractDetailInCafeteria(client, ctx, parsedId.data);
  return toContractDetailDto(updated, ctx, now);
}

/** Transitions a contract to ACTIVE (from DRAFT or SUSPENDED), enforcing BR-11 & overlap exclusion. */
export async function activateContract(
  client: PrismaClient,
  ctx: AuthContext,
  contractId: string,
  now: Date = new Date(),
): Promise<ContractDetailDto> {
  assertContractWritePermission(ctx);

  const parsedId = contractIdSchema.safeParse(contractId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid contract ID.");
  }

  const existing = await findContractDetailInCafeteria(client, ctx, parsedId.data);
  if (!canTransitionContractStatus(existing.status, "ACTIVE")) {
    throw new ConflictError(`Cannot activate a ${existing.status.toLowerCase()} contract.`);
  }

  if (existing.meals.length === 0) {
    throw new ValidationError("Select at least one meal type before activating this contract.");
  }

  try {
    const updated = await updateContractStatusInCafeteria(
      client,
      ctx,
      existing.id,
      existing.status,
      "ACTIVE",
    );
    if (!updated) {
      throw new ConflictError(
        "Contract status changed concurrently. Please refresh and try again.",
      );
    }
    return toContractDetailDto(updated, ctx, now);
  } catch (error) {
    if (isOverlapExclusionError(error)) {
      throw new ConflictError("This student already has an active contract covering those dates.");
    }
    throw error;
  }
}

/** Suspends an ACTIVE contract. */
export async function suspendContract(
  client: PrismaClient,
  ctx: AuthContext,
  contractId: string,
  now: Date = new Date(),
): Promise<ContractDetailDto> {
  assertContractWritePermission(ctx);

  const parsedId = contractIdSchema.safeParse(contractId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid contract ID.");
  }

  const existing = await findContractDetailInCafeteria(client, ctx, parsedId.data);
  if (!canTransitionContractStatus(existing.status, "SUSPENDED")) {
    throw new ConflictError(`Cannot suspend a ${existing.status.toLowerCase()} contract.`);
  }

  const updated = await updateContractStatusInCafeteria(
    client,
    ctx,
    existing.id,
    "SUSPENDED" === existing.status ? "SUSPENDED" : existing.status,
    "SUSPENDED",
  );
  if (!updated) {
    throw new ConflictError("Contract status changed concurrently. Please refresh and try again.");
  }

  return toContractDetailDto(updated, ctx, now);
}

/** Cancels a DRAFT, ACTIVE, or SUSPENDED contract (final state). */
export async function cancelContract(
  client: PrismaClient,
  ctx: AuthContext,
  contractId: string,
  now: Date = new Date(),
): Promise<ContractDetailDto> {
  assertContractWritePermission(ctx);

  const parsedId = contractIdSchema.safeParse(contractId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid contract ID.");
  }

  const existing = await findContractDetailInCafeteria(client, ctx, parsedId.data);
  if (!canTransitionContractStatus(existing.status, "CANCELLED")) {
    throw new ConflictError("Contract is already cancelled.");
  }

  const updated = await updateContractStatusInCafeteria(
    client,
    ctx,
    existing.id,
    existing.status,
    "CANCELLED",
  );
  if (!updated) {
    throw new ConflictError("Contract status changed concurrently. Please refresh and try again.");
  }

  return toContractDetailDto(updated, ctx, now);
}
