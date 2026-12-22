import type { ErrorRequestHandler } from "express";
import { AppError } from "../lib/errors.js";
import { logServerError } from "../lib/logger.js";

/**
 * Global Express error handler converting known `AppError` instances and
 * unexpected errors into safe JSON responses without leaking internals.
 */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }

  if (
    typeof err === "object" &&
    err !== null &&
    "type" in err &&
    (err as { type?: unknown }).type === "entity.parse.failed"
  ) {
    res.status(400).json({ error: "Invalid request body.", code: "VALIDATION_ERROR" });
    return;
  }

  logServerError("api.unhandled_error", err);
  res.status(500).json({ error: "An unexpected error occurred.", code: "INTERNAL_ERROR" });
};
