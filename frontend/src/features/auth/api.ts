import type { LoginResponse, LogoutResponse } from "@cafeteria/contracts";
import { apiRequest } from "@/lib/api-client";

export function loginRequest(input: { email: string; password: string }): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: input,
  });
}

export function logoutRequest(): Promise<LogoutResponse> {
  return apiRequest<LogoutResponse>("/api/auth/logout", {
    method: "POST",
  });
}
