import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireSameOrigin } from "../../middleware/csrf.js";
import {
  adjustBalanceController,
  creditBalanceController,
  debitBalanceController,
  listTransactionsController,
} from "./controller.js";

export const balanceRouter = Router();

balanceRouter.post(
  "/credit",
  requireSameOrigin,
  requireAuth("balance:credit"),
  creditBalanceController,
);
balanceRouter.post(
  "/debit",
  requireSameOrigin,
  requireAuth("balance:debit"),
  debitBalanceController,
);
balanceRouter.post(
  "/adjust",
  requireSameOrigin,
  requireAuth("balance:debit"),
  adjustBalanceController,
);

export const transactionsRouter = Router();

transactionsRouter.get("/", requireAuth("transactions:read"), listTransactionsController);
