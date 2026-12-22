import type {
  BalanceTransactionDto,
  DashboardSummaryDto,
  OwnerProfileDto,
  PaginatedResponse,
  StudentDetailDto,
  StudentSummaryDto,
} from "@cafeteria/contracts";
import { serverApiRequest } from "@/lib/server-session";

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && String(value).length > 0) {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export function getDashboardSummaryServer(): Promise<DashboardSummaryDto> {
  return serverApiRequest<DashboardSummaryDto>("/api/dashboard");
}

export function getOwnerProfileServer(): Promise<OwnerProfileDto> {
  return serverApiRequest<OwnerProfileDto>("/api/account/profile");
}

export function listStudentsServer(params: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<StudentSummaryDto>> {
  return serverApiRequest<PaginatedResponse<StudentSummaryDto>>(
    `/api/students${toQueryString(params)}`,
  );
}

export function getStudentDetailServer(studentId: string): Promise<StudentDetailDto> {
  return serverApiRequest<StudentDetailDto>(`/api/students/${encodeURIComponent(studentId)}`);
}

export function listStudentTransactionsServer(
  studentId: string,
  params: { page?: number; pageSize?: number } = {},
): Promise<PaginatedResponse<BalanceTransactionDto>> {
  return serverApiRequest<PaginatedResponse<BalanceTransactionDto>>(
    `/api/students/${encodeURIComponent(studentId)}/transactions${toQueryString(params)}`,
  );
}

export function listBalanceTransactionsServer(params: {
  q?: string;
  type?: string;
  studentId?: string;
  fromDate?: string;
  toDate?: string;
  page?: string | number;
  pageSize?: number;
}): Promise<PaginatedResponse<BalanceTransactionDto>> {
  return serverApiRequest<PaginatedResponse<BalanceTransactionDto>>(
    `/api/transactions${toQueryString(params)}`,
  );
}
