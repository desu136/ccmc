import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { getDashboardController } from "./controller.js";

export const dashboardRouter = Router();

dashboardRouter.get("/", requireAuth("dashboard:read"), getDashboardController);
