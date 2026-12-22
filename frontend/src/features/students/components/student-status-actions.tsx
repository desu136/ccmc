"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBanner } from "@/components/ui/feedback-states";
import type { StudentStatus } from "@cafeteria/contracts";
import {
  deactivateStudentApi as deactivateStudentAction,
  reactivateStudentApi as reactivateStudentAction,
} from "@/features/students/api";

export interface StudentStatusActionsProps {
  studentId: string;
  studentName: string;
  studentNumber: string;
  status: StudentStatus;
}

export function StudentStatusActions({
  studentId,
  studentName,
  studentNumber,
  status,
}: StudentStatusActionsProps) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDeactivate() {
    setError(null);
    setIsPending(true);
    try {
      const result = await deactivateStudentAction(studentId);
      if (!result.ok) {
        setError(result.error);
        setConfirmOpen(false);
        return;
      }
      setConfirmOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
      setConfirmOpen(false);
    } finally {
      setIsPending(false);
    }
  }

  async function handleReactivate() {
    setError(null);
    setIsPending(true);
    try {
      const result = await reactivateStudentAction(studentId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <StatusBanner tone="validation-error" message={error} /> : null}

      {status === "ACTIVE" ? (
        <Button
          variant="danger"
          onClick={() => setConfirmOpen(true)}
          disabled={isPending}
          fullWidth
        >
          Deactivate student
        </Button>
      ) : (
        <Button variant="primary" onClick={handleReactivate} disabled={isPending} fullWidth>
          {isPending ? "Updating..." : "Reactivate student"}
        </Button>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Deactivate student?"
        description={`Deactivating ${studentName} (${studentNumber}) blocks balance credits and deductions until reactivated. Current balance and transaction history are kept.`}
        confirmLabel={isPending ? "Deactivating..." : "Deactivate"}
        cancelLabel="Cancel"
        isDestructive
        isPending={isPending}
        onConfirm={handleDeactivate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
