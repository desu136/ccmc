"use server";

import { revalidatePath } from "next/cache";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  deactivateStudent,
  editStudent,
  reactivateStudent,
  registerStudent,
} from "@/features/students/service";

export type StudentActionResult =
  | { ok: true; studentId: string; studentNumber: string }
  | { ok: false; error: string };

function toSafeActionError(error: unknown, fallback: string): StudentActionResult {
  if (error instanceof AppError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: fallback };
}

export async function registerStudentAction(input: {
  fullName: string;
  phone?: string;
}): Promise<StudentActionResult> {
  try {
    const ctx = await requireApiSession("students:write");
    const created = await registerStudent(getDb(), ctx, input);
    revalidatePath("/dashboard");
    revalidatePath("/students");
    return {
      ok: true,
      studentId: created.id,
      studentNumber: created.studentNumber,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to register student. Please try again.");
  }
}

export async function editStudentAction(
  studentId: string,
  input: { fullName: string; phone?: string },
): Promise<StudentActionResult> {
  try {
    const ctx = await requireApiSession("students:write");
    const updated = await editStudent(getDb(), ctx, studentId, input);
    revalidatePath("/dashboard");
    revalidatePath("/students");
    revalidatePath(`/students/${studentId}`);
    return {
      ok: true,
      studentId: updated.id,
      studentNumber: updated.studentNumber,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to update student. Please try again.");
  }
}

export async function deactivateStudentAction(studentId: string): Promise<StudentActionResult> {
  try {
    const ctx = await requireApiSession("students:write");
    const updated = await deactivateStudent(getDb(), ctx, studentId);
    revalidatePath("/dashboard");
    revalidatePath("/students");
    revalidatePath(`/students/${studentId}`);
    return {
      ok: true,
      studentId: updated.id,
      studentNumber: updated.studentNumber,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to deactivate student. Please try again.");
  }
}

export async function reactivateStudentAction(studentId: string): Promise<StudentActionResult> {
  try {
    const ctx = await requireApiSession("students:write");
    const updated = await reactivateStudent(getDb(), ctx, studentId);
    revalidatePath("/dashboard");
    revalidatePath("/students");
    revalidatePath(`/students/${studentId}`);
    return {
      ok: true,
      studentId: updated.id,
      studentNumber: updated.studentNumber,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to reactivate student. Please try again.");
  }
}
