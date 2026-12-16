"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { createDraftContractAction, editDraftContractAction } from "@/features/contracts/actions";
import type { ContractMealDto } from "@/features/contracts/service";

export interface StudentOption {
  id: string;
  studentNumber: string;
  fullName: string;
}

export interface ContractFormProps {
  mode: "create" | "edit";
  contractId?: string;
  studentId?: string;
  studentOptions?: StudentOption[];
  mealTypes: ContractMealDto[];
  currencyCode: string;
  initialStartDate?: string;
  initialEndDate?: string;
  initialTotalAmount?: string;
  initialMealTypeIds?: number[];
}

export function ContractForm({
  mode,
  contractId,
  studentId: fixedStudentId = "",
  studentOptions = [],
  mealTypes,
  currencyCode,
  initialStartDate = "",
  initialEndDate = "",
  initialTotalAmount = "",
  initialMealTypeIds = [],
}: ContractFormProps) {
  const router = useRouter();
  const [selectedStudentId, setSelectedStudentId] = useState(fixedStudentId);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [totalAmount, setTotalAmount] = useState(initialTotalAmount);
  const [selectedMeals, setSelectedMeals] = useState<number[]>(initialMealTypeIds);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function toggleMeal(mealTypeId: number) {
    setSelectedMeals((prev) =>
      prev.includes(mealTypeId) ? prev.filter((id) => id !== mealTypeId) : [...prev, mealTypeId],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (mode === "create" && !selectedStudentId) {
      setError("Select a student.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        mode === "create"
          ? await createDraftContractAction({
              studentId: selectedStudentId,
              startDate,
              endDate,
              totalAmount,
              mealTypeIds: selectedMeals,
            })
          : await editDraftContractAction(contractId!, {
              startDate,
              endDate,
              totalAmount,
              mealTypeIds: selectedMeals,
            });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (mode === "create") {
        router.push(`/contracts/${result.contractId}`);
        router.refresh();
        return;
      }

      setSuccess("Draft contract updated.");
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

      {mode === "create" && !fixedStudentId ? (
        <div className="space-y-1.5">
          <label htmlFor="studentId" className="block text-base font-medium text-slate-900">
            Student
          </label>
          <select
            id="studentId"
            name="studentId"
            value={selectedStudentId}
            onChange={(event) => setSelectedStudentId(event.target.value)}
            disabled={isSubmitting}
            className="block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <option value="">Select a student...</option>
            {studentOptions.map((student) => (
              <option key={student.id} value={student.id}>
                {student.studentNumber} — {student.fullName}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          id="startDate"
          name="startDate"
          type="date"
          label="Start date"
          required
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          disabled={isSubmitting}
        />

        <FormField
          id="endDate"
          name="endDate"
          type="date"
          label="End date"
          required
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <FormField
        id="totalAmount"
        name="totalAmount"
        type="text"
        inputMode="decimal"
        label={`Total amount (${currencyCode})`}
        required
        placeholder="e.g. 1500.00"
        value={totalAmount}
        onChange={(event) => setTotalAmount(event.target.value)}
        disabled={isSubmitting}
      />

      <fieldset className="space-y-2">
        <legend className="text-base font-medium text-slate-900">Permitted meals</legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {mealTypes.map((mealType) => {
            const checked = selectedMeals.includes(mealType.id);
            return (
              <label
                key={mealType.id}
                className={[
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 text-base font-medium transition",
                  checked
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
                ].join(" ")}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleMeal(mealType.id)}
                  disabled={isSubmitting}
                  className="h-5 w-5 accent-slate-900"
                />
                <span>{mealType.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <Button type="submit" disabled={isSubmitting} fullWidth>
        {isSubmitting
          ? "Saving..."
          : mode === "create"
            ? "Create draft contract"
            : "Save draft changes"}
      </Button>
    </form>
  );
}
