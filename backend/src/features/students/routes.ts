import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireSameOrigin } from "../../middleware/csrf.js";
import {
  getStudentBalanceController,
  listStudentTransactionsController,
} from "../balance/controller.js";
import {
  createStudentController,
  getStudentController,
  listStudentsController,
  searchStudentsController,
  updateStudentController,
  updateStudentStatusController,
} from "./controller.js";

export const studentsRouter = Router();

studentsRouter.get("/", requireAuth("students:read"), listStudentsController);
studentsRouter.post("/", requireSameOrigin, requireAuth("students:write"), createStudentController);

// Must stay registered BEFORE "/:id"
studentsRouter.get("/search", requireAuth("students:search"), searchStudentsController);

studentsRouter.get("/:id", requireAuth("students:read"), getStudentController);
studentsRouter.patch(
  "/:id",
  requireSameOrigin,
  requireAuth("students:write"),
  updateStudentController,
);
studentsRouter.patch(
  "/:id/status",
  requireSameOrigin,
  requireAuth("students:write"),
  updateStudentStatusController,
);
studentsRouter.get("/:id/balance", requireAuth("balance:read"), getStudentBalanceController);
studentsRouter.get(
  "/:id/transactions",
  requireAuth("transactions:read"),
  listStudentTransactionsController,
);
