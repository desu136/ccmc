import type { BalanceTransactionDto } from "@cafeteria/contracts";
import { toMoneyString } from "../../lib/money.js";
import { formatStudentNumber } from "../students/format.js";
import type { TransactionRowWithRelations } from "./repository.js";

/** Maps a Prisma balance transaction row into the public API DTO. */
export function toTransactionDto(
  row: TransactionRowWithRelations,
  currencyCode: string,
): BalanceTransactionDto {
  return {
    id: row.id,
    studentId: row.student.id,
    studentNumber: formatStudentNumber(row.student.studentNumber),
    studentName: row.student.fullName,
    studentStatus: row.student.status,
    type: row.type,
    amount: toMoneyString(row.amount),
    currencyCode,
    description: row.description,
    createdById: row.createdBy.id,
    createdByName: row.createdBy.fullName,
    createdAt: row.createdAt.toISOString(),
  };
}
