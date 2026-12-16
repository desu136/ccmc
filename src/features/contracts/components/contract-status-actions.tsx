"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBanner } from "@/components/ui/feedback-states";
import type { ContractStatus } from "@/generated/prisma/client";
import {
  activateContractAction,
  cancelContractAction,
  suspendContractAction,
} from "@/features/contracts/actions";

export interface ContractStatusActionsProps {
  contractId: string;
  status: ContractStatus;
}

export function ContractStatusActions({ contractId, status }: ContractStatusActionsProps) {
  const router = useRouter();
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runAction(action: (id: string) => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    setIsPending(true);
    try {
      const result = await action(contractId);
      if (!result.ok) {
        setError(result.error ?? "Action failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setIsPending(false);
      setConfirmCancelOpen(false);
    }
  }

  if (status === "CANCELLED") {
    return (
      <p className="text-sm text-slate-600">This contract is cancelled and cannot be changed.</p>
    );
  }

  return (
    <div className="space-y-3">
      {error ? <StatusBanner tone="validation-error" message={error} /> : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        {status === "DRAFT" ? (
          <Button
            variant="primary"
            onClick={() => runAction(activateContractAction)}
            disabled={isPending}
            fullWidth
          >
            {isPending ? "Updating..." : "Activate contract"}
          </Button>
        ) : null}

        {status === "ACTIVE" ? (
          <Button
            variant="secondary"
            onClick={() => runAction(suspendContractAction)}
            disabled={isPending}
            fullWidth
          >
            {isPending ? "Updating..." : "Suspend contract"}
          </Button>
        ) : null}

        {status === "SUSPENDED" ? (
          <Button
            variant="primary"
            onClick={() => runAction(activateContractAction)}
            disabled={isPending}
            fullWidth
          >
            {isPending ? "Updating..." : "Resume contract"}
          </Button>
        ) : null}

        <Button
          variant="danger"
          onClick={() => setConfirmCancelOpen(true)}
          disabled={isPending}
          fullWidth
        >
          Cancel contract
        </Button>
      </div>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancel contract?"
        description="Cancelling a contract is final and cannot be undone. Historical payments and meal records are preserved."
        confirmLabel={isPending ? "Cancelling..." : "Cancel contract"}
        cancelLabel="Keep contract"
        isDestructive
        isPending={isPending}
        onConfirm={() => runAction(cancelContractAction)}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </div>
  );
}
