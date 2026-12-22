import type { NextFunction, Request, Response } from "express";
import { isSameOriginHeaders } from "../lib/csrf.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Express middleware enforcing same-origin CSRF protection on all
 * state-changing HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`).
 */
export function requireSameOrigin(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  if (!isSameOriginHeaders({ get: (name) => req.get(name) })) {
    res.status(403).json({ error: "Invalid request origin.", code: "FORBIDDEN" });
    return;
  }

  next();
}
