"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import {
  BalanceOperationModal,
  type BalanceStudentTarget,
} from "@/features/balance/components/balance-operation-modal";

export function StudentBalanceActions({ student }: { student: BalanceStudentTarget }) {
  const [modalMode, setModalMode] = useState<"CREDIT" | "DEBIT" | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const isInactive = student.status === "INACTIVE";

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={isInactive}
          onClick={() => {
            setBannerMessage(null);
            setModalMode("CREDIT");
          }}
          fullWidth
        >
          <PlusIcon className="h-4 w-4" />
          <span>Add balance</span>
        </Button>

        <Button
          type="button"
          variant="danger"
          size="md"
          disabled={isInactive}
          onClick={() => {
            setBannerMessage(null);
            setModalMode("DEBIT");
          }}
          fullWidth
        >
          <MinusIcon className="h-4 w-4" />
          <span>Deduct balance</span>
        </Button>
      </div>

      {isInactive ? (
        <p className="text-xs font-medium text-stone-600">
          Reactivate this student below to enable balance credits or deductions.
        </p>
      ) : null}

      {bannerMessage ? <StatusBanner tone="success" message={bannerMessage} /> : null}

      <BalanceOperationModal
        open={modalMode !== null}
        mode={modalMode ?? "CREDIT"}
        fixedStudent={student}
        onClose={() => setModalMode(null)}
        onCompleted={({ message }) => setBannerMessage(message)}
      />
    </div>
  );
}
