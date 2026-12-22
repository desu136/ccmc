import type { Request, Response } from "express";
import { getDb } from "../../db/prisma.js";
import {
  addStudentBalance,
  adjustBalanceTransaction,
  deductStudentBalance,
  getStudentBalance,
  listBalanceTransactions,
  listStudentTransactions,
} from "./service.js";

function getParamId(req: Request): string {
  const id = req.params.id;
  return typeof id === "string" ? id : "";
}

function parseBalanceBody(body: unknown) {
  return typeof body === "object" && body !== null
    ? {
        studentId:
          "studentId" in body && typeof body.studentId === "string" ? body.studentId : "",
        amount: "amount" in body && typeof body.amount === "string" ? body.amount : "",
        description:
          "description" in body && typeof body.description === "string"
            ? body.description
            : undefined,
      }
    : { studentId: "", amount: "" };
}

export async function creditBalanceController(req: Request, res: Response): Promise<void> {
  const result = await addStudentBalance(getDb(), req.auth!, parseBalanceBody(req.body));
  res.status(201).json(result);
}

export async function debitBalanceController(req: Request, res: Response): Promise<void> {
  const result = await deductStudentBalance(getDb(), req.auth!, parseBalanceBody(req.body));
  res.status(201).json(result);
}

export async function adjustBalanceController(req: Request, res: Response): Promise<void> {
  const body = typeof req.body === "object" && req.body !== null ? req.body : {};
  const result = await adjustBalanceTransaction(getDb(), req.auth!, {
    transactionId:
      "transactionId" in body && typeof body.transactionId === "string" ? body.transactionId : "",
    reason: "reason" in body && typeof body.reason === "string" ? body.reason : "",
  });
  res.status(201).json(result);
}

export async function getStudentBalanceController(req: Request, res: Response): Promise<void> {
  const result = await getStudentBalance(getDb(), req.auth!, getParamId(req));
  res.status(200).json(result);
}

export async function listStudentTransactionsController(
  req: Request,
  res: Response,
): Promise<void> {
  const result = await listStudentTransactions(getDb(), req.auth!, getParamId(req), {
    type: req.query.type,
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
    page: req.query.page,
    pageSize: req.query.pageSize,
  });
  res.status(200).json(result);
}

export async function listTransactionsController(req: Request, res: Response): Promise<void> {
  const result = await listBalanceTransactions(getDb(), req.auth!, {
    type: req.query.type,
    studentId: req.query.studentId,
    q: req.query.q,
    fromDate: req.query.fromDate,
    toDate: req.query.toDate,
    page: req.query.page,
    pageSize: req.query.pageSize,
  });
  res.status(200).json(result);
}
