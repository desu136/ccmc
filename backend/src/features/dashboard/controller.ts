import type { Request, Response } from "express";
import { getDb } from "../../db/prisma.js";
import { getDashboardSummary } from "./service.js";

export async function getDashboardController(req: Request, res: Response): Promise<void> {
  const summary = await getDashboardSummary(getDb(), req.auth!);
  res.status(200).json(summary);
}
