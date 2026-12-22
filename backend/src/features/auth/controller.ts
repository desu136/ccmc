import type { Request, Response } from "express";
import { getDb } from "../../db/prisma.js";
import { UnauthenticatedError } from "../../lib/errors.js";
import { logServerError } from "../../lib/logger.js";
import { loginWithPassword, logoutBySessionToken } from "./service.js";
import {
  buildSessionCookieOptions,
  getSessionTokenFromRequest,
  SESSION_COOKIE_NAME,
} from "./session.js";

export async function loginController(req: Request, res: Response): Promise<void> {
  const body = typeof req.body === "object" && req.body !== null ? req.body : {};
  const email = "email" in body && typeof body.email === "string" ? body.email : "";
  const password = "password" in body && typeof body.password === "string" ? body.password : "";

  try {
    const result = await loginWithPassword(getDb(), { email, password });
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }

    res.cookie(
      SESSION_COOKIE_NAME,
      result.token,
      buildSessionCookieOptions(result.expiresAt, req),
    );
    res.status(200).json({ ok: true, redirectTo: "/dashboard" });
  } catch (error) {
    logServerError("auth.login_error", error);
    res.status(500).json({
      error: "Unable to sign in right now. Please try again.",
      code: "INTERNAL_ERROR",
    });
  }
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const rawToken = getSessionTokenFromRequest(req);
  try {
    await logoutBySessionToken(getDb(), rawToken);
  } catch (error) {
    logServerError("auth.logout_error", error);
  }

  res.cookie(SESSION_COOKIE_NAME, "", buildSessionCookieOptions(new Date(0), req));
  res.status(200).json({ ok: true });
}

export function meController(req: Request, res: Response): void {
  if (!req.auth) {
    throw new UnauthenticatedError();
  }

  res.status(200).json({
    user: req.auth.user,
    cafeteria: req.auth.cafeteria,
    role: req.auth.role,
  });
}
