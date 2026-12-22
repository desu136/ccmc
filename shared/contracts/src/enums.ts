export const MEMBERSHIP_ROLES = ["OWNER"] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const STUDENT_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const BALANCE_TRANSACTION_TYPES = ["CREDIT", "DEBIT"] as const;
export type BalanceTransactionType = (typeof BALANCE_TRANSACTION_TYPES)[number];
