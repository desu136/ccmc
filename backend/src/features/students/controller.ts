import type { Request, Response } from "express";
import type { StudentStatus } from "@cafeteria/contracts";
import { getDb } from "../../db/prisma.js";
import {
  editStudent,
  getStudentDetail,
  listStudents,
  registerStudent,
  searchStudents,
  updateStudentStatus,
} from "./service.js";

function getParamId(req: Request): string {
  const id = req.params.id;
  return typeof id === "string" ? id : "";
}

export async function listStudentsController(req: Request, res: Response): Promise<void> {
  const result = await listStudents(getDb(), req.auth!, {
    q: req.query.q,
    status: req.query.status,
    page: req.query.page,
    pageSize: req.query.pageSize,
  });
  res.status(200).json(result);
}

export async function createStudentController(req: Request, res: Response): Promise<void> {
  const body = typeof req.body === "object" && req.body !== null ? req.body : {};
  const student = await registerStudent(getDb(), req.auth!, {
    fullName: "fullName" in body && typeof body.fullName === "string" ? body.fullName : "",
    phone: "phone" in body && typeof body.phone === "string" ? body.phone : undefined,
  });
  res.status(201).json(student);
}

export async function searchStudentsController(req: Request, res: Response): Promise<void> {
  const rawStatus = typeof req.query.status === "string" ? req.query.status : undefined;
  const status =
    rawStatus === "ACTIVE" || rawStatus === "INACTIVE" || rawStatus === "ALL"
      ? rawStatus
      : undefined;
  const result = await searchStudents(getDb(), req.auth!, {
    q: typeof req.query.q === "string" ? req.query.q : "",
    status,
    page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
    pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined,
  });
  res.status(200).json(result);
}

export async function getStudentController(req: Request, res: Response): Promise<void> {
  const student = await getStudentDetail(getDb(), req.auth!, getParamId(req));
  res.status(200).json(student);
}

export async function updateStudentController(req: Request, res: Response): Promise<void> {
  const body = typeof req.body === "object" && req.body !== null ? req.body : {};
  const student = await editStudent(getDb(), req.auth!, getParamId(req), {
    fullName: "fullName" in body && typeof body.fullName === "string" ? body.fullName : "",
    phone: "phone" in body && typeof body.phone === "string" ? body.phone : undefined,
  });
  res.status(200).json(student);
}

export async function updateStudentStatusController(req: Request, res: Response): Promise<void> {
  const body = typeof req.body === "object" && req.body !== null ? req.body : {};
  const rawStatus = "status" in body ? body.status : undefined;
  const student = await updateStudentStatus(getDb(), req.auth!, getParamId(req), {
    status: rawStatus as StudentStatus,
  });
  res.status(200).json(student);
}
