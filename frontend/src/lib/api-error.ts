import type { ApiErrorBody, ApiErrorCode } from "@cafeteria/contracts";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: ApiErrorCode;

  constructor(message: string, status: number, code?: ApiErrorCode) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export async function parseApiErrorResponse(res: Response): Promise<ApiClientError> {
  let message = `Request failed (${res.status}).`;
  let code: ApiErrorCode | undefined;

  try {
    const body = (await res.json()) as Partial<ApiErrorBody>;
    if (body && typeof body.error === "string" && body.error.trim().length > 0) {
      message = body.error;
    }
    if (body && typeof body.code === "string") {
      code = body.code;
    }
  } catch {
    // Keep fallback message when body is not JSON
  }

  return new ApiClientError(message, res.status, code);
}
