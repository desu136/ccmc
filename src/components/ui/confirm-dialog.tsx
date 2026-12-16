"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { UI_STRINGS } from "@/lib/strings";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Keyboard-accessible confirmation dialog for high-impact actions
 * (cancelling a contract, voiding a meal, refunding a payment, deactivating a student).
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = UI_STRINGS.dialog.confirmDefault,
  cancelLabel = UI_STRINGS.dialog.cancelDefault,
  isDestructive = true,
  isPending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    cancelButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isPending, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 sm:items-center"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">
          {title}
        </h2>
        <p id={descriptionId} className="mt-2 text-base text-slate-700">
          {description}
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row-reverse">
          <Button
            variant={isDestructive ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={isPending}
            fullWidth
          >
            {confirmLabel}
          </Button>
          <Button
            ref={cancelButtonRef}
            variant="secondary"
            onClick={onCancel}
            disabled={isPending}
            fullWidth
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
