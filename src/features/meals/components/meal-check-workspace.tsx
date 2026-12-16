"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingState, NetworkErrorState, StatusBanner } from "@/components/ui/feedback-states";
import { StatusBadge } from "@/components/ui/status-badge";
import type { RecordedMealDto, StudentEligibilityDto } from "@/features/meals/service";
import {
  StudentSearch,
  type StudentSearchResultItem,
} from "@/features/students/components/student-search";
import { formatMoney } from "@/lib/money";

export function MealCheckWorkspace() {
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [eligibility, setEligibility] = useState<StudentEligibilityDto | null>(null);
  const [isLoadingEligibility, setIsLoadingEligibility] = useState(false);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);

  const [recordingMealTypeId, setRecordingMealTypeId] = useState<number | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    tone: "success" | "validation-error" | "network-error";
    message: string;
  } | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const eligibilityReqRef = useRef(0);

  const loadEligibility = useCallback(async (studentId: string) => {
    const requestId = ++eligibilityReqRef.current;
    setIsLoadingEligibility(true);
    setEligibilityError(null);

    try {
      const response = await fetch(`/api/students/${studentId}/eligibility`, {
        cache: "no-store",
      });
      if (requestId !== eligibilityReqRef.current) return;

      const payload = (await response.json().catch(() => null)) as
        (StudentEligibilityDto & { error?: string }) | null;

      if (!response.ok || !payload || "error" in payload) {
        setEligibilityError(
          payload?.error ?? "Unable to load student eligibility. Please try again.",
        );
        return;
      }

      setEligibility(payload);
    } catch {
      if (requestId !== eligibilityReqRef.current) return;
      setEligibilityError("Network error while checking eligibility. Check your connection.");
    } finally {
      if (requestId === eligibilityReqRef.current) {
        setIsLoadingEligibility(false);
      }
    }
  }, []);

  function handleSelectStudent(student: StudentSearchResultItem) {
    setSelectedStudentId(student.id);
    setEligibility(null);
    setActionBanner(null);
    void loadEligibility(student.id);
  }

  function handleNextStudent() {
    eligibilityReqRef.current += 1;
    setSelectedStudentId(null);
    setEligibility(null);
    setEligibilityError(null);
    setActionBanner(null);
    setResetSignal((n) => n + 1);
  }

  async function handleRecordMeal(mealTypeId: number) {
    if (!eligibility || recordingMealTypeId !== null) return;

    const studentId = eligibility.student.id;
    setRecordingMealTypeId(mealTypeId);
    setActionBanner(null);

    try {
      const response = await fetch("/api/meals/record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, mealTypeId }),
      });

      const payload = (await response.json().catch(() => null)) as
        (RecordedMealDto & { error?: string }) | null;

      if (!response.ok || !payload || "error" in payload) {
        setActionBanner({
          tone: "validation-error",
          message: payload?.error ?? "Meal could not be recorded.",
        });
        await loadEligibility(studentId);
        return;
      }

      setActionBanner({
        tone: "success",
        message: `Recorded ${payload.mealTypeName} for ${payload.studentName} (${payload.studentNumber}).`,
      });
      await loadEligibility(studentId);
    } catch {
      // Never show an uncommitted meal as served when connection is lost (AT-15, NFR-REL-06)
      setActionBanner({
        tone: "network-error",
        message: "Connection lost. The meal was NOT confirmed. Rechecking current status...",
      });
      await loadEligibility(studentId);
    } finally {
      setRecordingMealTypeId(null);
    }
  }

  return (
    <div className="space-y-5">
      <StudentSearch
        mode="select"
        onSelectStudent={handleSelectStudent}
        autoFocus
        resetSignal={resetSignal}
      />

      {actionBanner ? (
        <StatusBanner
          tone={actionBanner.tone}
          message={actionBanner.message}
          action={
            actionBanner.tone === "success" ? (
              <Button variant="secondary" onClick={handleNextStudent} fullWidth>
                Next student
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {isLoadingEligibility && !eligibility ? (
        <LoadingState label="Checking eligibility..." />
      ) : null}

      {eligibilityError && selectedStudentId ? (
        <NetworkErrorState
          message={eligibilityError}
          onRetry={() => void loadEligibility(selectedStudentId)}
        />
      ) : null}

      {eligibility ? (
        <div className="space-y-4 rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-600">
                {eligibility.student.studentNumber}
              </p>
              <h2 className="truncate text-xl font-semibold text-slate-900">
                {eligibility.student.fullName}
              </h2>
              <p className="text-xs text-slate-500">Service date: {eligibility.serviceDate}</p>
            </div>
            <StatusBadge status={eligibility.student.status} />
          </div>

          {eligibility.contractSummary ? (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  Contract: {eligibility.contractSummary.startDate} to{" "}
                  {eligibility.contractSummary.endDate}
                </span>
                <div className="flex items-center gap-1.5">
                  <StatusBadge status={eligibility.contractSummary.status} />
                  {eligibility.contractSummary.isExpired ? <StatusBadge status="EXPIRED" /> : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-700">
                  Paid:{" "}
                  <strong className="text-slate-900">
                    {formatMoney(
                      eligibility.contractSummary.confirmedTotal,
                      eligibility.currencyCode,
                    )}
                  </strong>{" "}
                  / {formatMoney(eligibility.contractSummary.totalAmount, eligibility.currencyCode)}
                </span>
                <StatusBadge
                  status={eligibility.contractSummary.isFullyPaid ? "CONFIRMED" : "PENDING"}
                  label={eligibility.contractSummary.isFullyPaid ? "Paid in full" : "Unpaid"}
                />
              </div>

              <p className="text-slate-700">
                Permitted meals:{" "}
                <strong className="text-slate-900">
                  {eligibility.contractSummary.includedMealCodes.length > 0
                    ? eligibility.contractSummary.includedMealCodes.join(", ")
                    : "None"}
                </strong>
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              No contract on file for this student.
            </div>
          )}

          <div className="space-y-2.5">
            {eligibility.meals.map((meal) => {
              const isAvailable = meal.status === "AVAILABLE";
              const isThisSaving = recordingMealTypeId === meal.mealTypeId;
              const isAnySaving = recordingMealTypeId !== null;

              return (
                <button
                  key={meal.mealTypeId}
                  type="button"
                  disabled={!isAvailable || isAnySaving}
                  onClick={() => void handleRecordMeal(meal.mealTypeId)}
                  className={[
                    "flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900",
                    isAvailable
                      ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800 active:bg-slate-950"
                      : "border-slate-200 bg-slate-100 text-slate-700",
                    "disabled:cursor-not-allowed disabled:opacity-75",
                  ].join(" ")}
                >
                  <div className="min-w-0">
                    <p className="text-base font-semibold">
                      {isThisSaving ? `Recording ${meal.name}...` : `Serve ${meal.name}`}
                    </p>
                    <p
                      className={[
                        "text-xs",
                        isAvailable ? "text-slate-200" : "text-slate-600",
                      ].join(" ")}
                    >
                      {meal.reasonMessage}
                    </p>
                  </div>
                  <StatusBadge status={meal.status} />
                </button>
              );
            })}
          </div>

          <Button variant="secondary" onClick={handleNextStudent} fullWidth>
            Clear &amp; search next student
          </Button>
        </div>
      ) : null}
    </div>
  );
}
