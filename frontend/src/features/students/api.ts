import type { StudentDetailDto, StudentSummaryDto } from "@cafeteria/contracts";
import { apiRequest, toSafeUiErrorMessage } from "@/lib/api-client";

export type StudentActionResult =
  | { ok: true; studentId: string; studentNumber: string }
  | { ok: false; error: string };

export async function registerStudentApi(input: {
  fullName: string;
  phone?: string;
}): Promise<StudentActionResult> {
  try {
    const created = await apiRequest<StudentSummaryDto>("/api/students", {
      method: "POST",
      body: input,
    });
    return { ok: true, studentId: created.id, studentNumber: created.studentNumber };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to register student. Please try again."),
    };
  }
}

export async function editStudentApi(
  studentId: string,
  input: { fullName: string; phone?: string },
): Promise<StudentActionResult> {
  try {
    const updated = await apiRequest<StudentDetailDto>(
      `/api/students/${encodeURIComponent(studentId)}`,
      {
        method: "PATCH",
        body: input,
      },
    );
    return { ok: true, studentId: updated.id, studentNumber: updated.studentNumber };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to update student. Please try again."),
    };
  }
}

export async function deactivateStudentApi(studentId: string): Promise<StudentActionResult> {
  try {
    const updated = await apiRequest<StudentDetailDto>(
      `/api/students/${encodeURIComponent(studentId)}/status`,
      {
        method: "PATCH",
        body: { status: "INACTIVE" },
      },
    );
    return { ok: true, studentId: updated.id, studentNumber: updated.studentNumber };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to deactivate student. Please try again."),
    };
  }
}

export async function reactivateStudentApi(studentId: string): Promise<StudentActionResult> {
  try {
    const updated = await apiRequest<StudentDetailDto>(
      `/api/students/${encodeURIComponent(studentId)}/status`,
      {
        method: "PATCH",
        body: { status: "ACTIVE" },
      },
    );
    return { ok: true, studentId: updated.id, studentNumber: updated.studentNumber };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to reactivate student. Please try again."),
    };
  }
}
