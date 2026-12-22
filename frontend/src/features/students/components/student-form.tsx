"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import {
  editStudentApi as editStudentAction,
  registerStudentApi as registerStudentAction,
} from "@/features/students/api";

export interface StudentFormProps {
  mode: "create" | "edit";
  studentId?: string;
  initialFullName?: string;
  initialPhone?: string | null;
}

export function StudentForm({
  mode,
  studentId,
  initialFullName = "",
  initialPhone = "",
}: StudentFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError("Full name is required.");
      return;
    }
    if (trimmedName.length > 160) {
      setError("Full name must be 160 characters or fewer.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        mode === "create"
          ? await registerStudentAction({ fullName: trimmedName, phone })
          : await editStudentAction(studentId!, { fullName: trimmedName, phone });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (mode === "create") {
        router.push(`/students/${result.studentId}`);
        router.refresh();
        return;
      }

      setSuccess("Student details saved.");
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error ? <StatusBanner tone="validation-error" message={error} /> : null}
      {success ? <StatusBanner tone="success" message={success} /> : null}

      <FormField
        id="fullName"
        name="fullName"
        type="text"
        label="Full name"
        required
        maxLength={160}
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        disabled={isSubmitting}
        placeholder="e.g. Abebe Bikila"
      />

      <FormField
        id="phone"
        name="phone"
        type="tel"
        label="Phone number (optional)"
        maxLength={32}
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        disabled={isSubmitting}
        placeholder="e.g. 0911000000"
      />

      <Button type="submit" disabled={isSubmitting} fullWidth>
        {isSubmitting ? "Saving..." : mode === "create" ? "Register student" : "Save changes"}
      </Button>
    </form>
  );
}
