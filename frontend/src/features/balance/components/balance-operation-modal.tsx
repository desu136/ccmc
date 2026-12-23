"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import type { StudentStatus } from "@cafeteria/contracts";
import {
  addBalanceApi as addBalanceAction,
  deductBalanceApi as deductBalanceAction,
} from "@/features/balance/api";
import {
  StudentSearch,
  type StudentBalanceUpdate,
  type StudentSearchResultItem,
} from "@/features/students/components/student-search";
import {
  addMoney,
  compareMoney,
  formatMoney,
  parsePositiveMoney,
  subtractMoney,
} from "@/lib/money";

export interface BalanceStudentTarget {
  id: string;
  studentNumber: string;
  fullName: string;
  balance: string;
  currencyCode: string;
  status: StudentStatus;
}

export interface BalanceOperationModalProps {
  open: boolean;
  mode: "CREDIT" | "DEBIT";
  fixedStudent?: BalanceStudentTarget;
  onClose: () => void;
  onCompleted?: (result: { message: string; newBalance: string; studentId: string }) => void;
}

export function BalanceOperationModal({
  open,
  mode,
  fixedStudent,
  onClose,
  onCompleted,
}: BalanceOperationModalProps) {
  if (!open) {
    return null;
  }

  return (
    <BalanceOperationModalContent
      key={`${mode}-${fixedStudent?.id ?? "picker"}-${fixedStudent?.balance ?? ""}`}
      mode={mode}
      fixedStudent={fixedStudent}
      onClose={onClose}
      onCompleted={onCompleted}
    />
  );
}

function BalanceOperationModalContent({
  mode,
  fixedStudent,
  onClose,
  onCompleted,
}: Omit<BalanceOperationModalProps, "open">) {
  const router = useRouter();
  const titleId = useId();
  const [selectedStudent, setSelectedStudent] = useState<BalanceStudentTarget | null>(
    fixedStudent ?? null,
  );
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [balanceUpdate, setBalanceUpdate] = useState<StudentBalanceUpdate | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const balanceUpdateSeqRef = useRef(0);

  const isCredit = mode === "CREDIT";
  const returnToSearchOnDebit = !isCredit && !fixedStudent;

  const returnToStudentSearch = useCallback(() => {
    setSelectedStudent(null);
    setAmount("");
    setDescription("");
    setError(null);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        if (returnToSearchOnDebit && selectedStudent) {
          returnToStudentSearch();
        } else {
          onClose();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose, returnToSearchOnDebit, returnToStudentSearch, selectedStudent]);

  const preview = useMemo(() => {
    if (!selectedStudent) return null;
    const trimmed = amount.trim();
    if (!trimmed) {
      return {
        valid: false,
        amountError: null as string | null,
        projectedBalance: selectedStudent.balance,
        exceedsBalance: false,
      };
    }

    try {
      const parsedAmount = parsePositiveMoney(trimmed);
      if (mode === "CREDIT") {
        const next = addMoney(selectedStudent.balance, parsedAmount);
        return {
          valid: true,
          amountError: null,
          projectedBalance: next.toFixed(2),
          exceedsBalance: false,
        };
      }

      const hasEnough = compareMoney(selectedStudent.balance, parsedAmount) >= 0;
      const next = subtractMoney(selectedStudent.balance, parsedAmount);
      return {
        valid: hasEnough,
        amountError: hasEnough
          ? null
          : `Deduction exceeds available balance (${formatMoney(selectedStudent.balance, selectedStudent.currencyCode)}).`,
        projectedBalance: next.toFixed(2),
        exceedsBalance: !hasEnough,
      };
    } catch {
      return {
        valid: false,
        amountError: "Enter a positive amount with up to 2 decimal places.",
        projectedBalance: selectedStudent.balance,
        exceedsBalance: false,
      };
    }
  }, [selectedStudent, amount, mode]);

  const isInactive = selectedStudent?.status === "INACTIVE";
  const canSubmit =
    Boolean(selectedStudent) && !isInactive && Boolean(preview?.valid) && !isSubmitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent || isSubmitting || submitInFlightRef.current) return;

    setError(null);

    if (selectedStudent.status !== "ACTIVE") {
      setError("Cannot update balance for an inactive student. Reactivate the student first.");
      return;
    }

    if (!preview?.valid) {
      setError(preview?.amountError ?? "Enter a valid positive amount.");
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);
    try {
      const result = isCredit
        ? await addBalanceAction({
            studentId: selectedStudent.id,
            amount: amount.trim(),
            description,
          })
        : await deductBalanceAction({
            studentId: selectedStudent.id,
            amount: amount.trim(),
            description,
          });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      const formattedNew = formatMoney(result.newBalance, result.currencyCode);
      const formattedAmount = formatMoney(amount.trim(), result.currencyCode);
      const message = isCredit
        ? `Added ${formattedAmount} to ${selectedStudent.fullName}. New balance: ${formattedNew}.`
        : `Deducted ${formattedAmount} from ${selectedStudent.fullName}. Remaining balance: ${formattedNew}.`;

      onCompleted?.({
        message,
        newBalance: result.newBalance,
        studentId: selectedStudent.id,
      });
      router.refresh();

      if (returnToSearchOnDebit) {
        balanceUpdateSeqRef.current += 1;
        setBalanceUpdate({
          studentId: selectedStudent.id,
          balance: result.newBalance,
          seq: balanceUpdateSeqRef.current,
        });
        setSuccessMessage(message);
        returnToStudentSearch();
      } else {
        onClose();
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-3 backdrop-blur-[2px] sm:p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3.5">
          <div className="flex items-center gap-3">
            <div
              className={[
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                isCredit ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-800",
              ].join(" ")}
            >
              {isCredit ? <PlusIcon className="h-5 w-5" /> : <MinusIcon className="h-5 w-5" />}
            </div>
            <div>
              <h2 id={titleId} className="text-lg font-bold text-stone-900">
                {isCredit ? "Add Balance (Credit)" : "Deduct Balance (Debit)"}
              </h2>
              <p className="text-xs text-stone-600">
                {isCredit
                  ? "Record cash or payment received from a student."
                  : "Deduct an amount from a student's available balance."}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-10 px-3 py-1.5 text-sm"
          >
            Close
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          {!fixedStudent ? (
            <div className={selectedStudent ? "hidden" : "space-y-4"}>
              {successMessage ? <StatusBanner tone="success" message={successMessage} /> : null}
              <StudentSearch
                mode="select"
                statusFilter="ACTIVE"
                label="Select active student"
                autoFocus
                balanceUpdate={balanceUpdate}
                onSelectStudent={(student: StudentSearchResultItem) => {
                  setSelectedStudent(student);
                  setAmount("");
                  setDescription("");
                  setError(null);
                  setSuccessMessage(null);
                }}
              />
            </div>
          ) : null}

          {selectedStudent ? (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error ? <StatusBanner tone="validation-error" message={error} /> : null}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-stone-900">
                    {selectedStudent.fullName}
                  </p>
                  <p className="font-mono text-xs font-semibold text-stone-600 tabular-nums">
                    {selectedStudent.studentNumber}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedStudent.status} />
                  {!fixedStudent ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isSubmitting}
                      onClick={() => {
                        setSuccessMessage(null);
                        returnToStudentSearch();
                      }}
                      className="min-h-9 px-2.5 py-1 text-xs"
                    >
                      Change
                    </Button>
                  ) : null}
                </div>
              </div>

              {isInactive ? (
                <StatusBanner
                  tone="validation-error"
                  message="This student is inactive. Reactivate the student before recording credits or deductions."
                />
              ) : null}

              <FormField
                id={`balance-amount-${mode.toLowerCase()}`}
                name="amount"
                type="text"
                inputMode="decimal"
                label={`Amount (${selectedStudent.currencyCode})`}
                placeholder="e.g. 250.00"
                required
                autoFocus
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                disabled={isSubmitting || isInactive}
                error={preview?.amountError}
              />

              <FormField
                id={`balance-desc-${mode.toLowerCase()}`}
                name="description"
                type="text"
                label="Description / Note (optional)"
                maxLength={300}
                placeholder={isCredit ? "e.g. Cash received at counter" : "e.g. Counter charge"}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={isSubmitting || isInactive}
              />

              <div className="space-y-2 rounded-2xl border border-stone-200 bg-stone-50/90 p-3.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-600">Current balance</span>
                  <span className="font-semibold text-stone-900 tabular-nums">
                    {formatMoney(selectedStudent.balance, selectedStudent.currencyCode)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-600">
                    {isCredit ? "Amount to add" : "Deduction amount"}
                  </span>
                  <span
                    className={[
                      "font-semibold tabular-nums",
                      isCredit ? "text-emerald-800" : "text-rose-700",
                    ].join(" ")}
                  >
                    {amount.trim() && !preview?.amountError
                      ? `${isCredit ? "+" : "−"} ${formatMoney(
                          parsePositiveMoney(amount.trim()),
                          selectedStudent.currencyCode,
                        )}`
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-stone-200 pt-2">
                  <span className="font-semibold text-stone-900">
                    {isCredit ? "Estimated new balance" : "Remaining balance"}
                  </span>
                  <span
                    className={[
                      "text-base font-bold tabular-nums",
                      preview?.exceedsBalance ? "text-rose-700" : "text-stone-900",
                    ].join(" ")}
                  >
                    {preview?.exceedsBalance
                      ? "Insufficient"
                      : formatMoney(
                          preview?.projectedBalance ?? selectedStudent.balance,
                          selectedStudent.currencyCode,
                        )}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row-reverse">
                <Button
                  type="submit"
                  variant={isCredit ? "primary" : "danger"}
                  disabled={!canSubmit}
                  fullWidth
                >
                  {isSubmitting
                    ? "Processing..."
                    : isCredit
                      ? "Confirm credit"
                      : "Confirm deduction"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (returnToSearchOnDebit) {
                      setSuccessMessage(null);
                      returnToStudentSearch();
                    } else {
                      onClose();
                    }
                  }}
                  disabled={isSubmitting}
                  fullWidth
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
}
