import type { DashboardSummaryDto } from "@cafeteria/contracts";
import { serverApiRequest } from "@/lib/server-session";

export function fetchDashboardSummaryServer(): Promise<DashboardSummaryDto> {
  return serverApiRequest<DashboardSummaryDto>("/api/dashboard");
}
