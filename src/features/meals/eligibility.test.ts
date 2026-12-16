import { describe, expect, it } from "vitest";
import {
  evaluateStudentEligibility,
  type EligibilityContractInput,
  type EligibilityMealTypeInput,
} from "@/features/meals/eligibility";

const MEAL_TYPES: EligibilityMealTypeInput[] = [
  { id: 1, code: "BREAKFAST", name: "Breakfast" },
  { id: 2, code: "LUNCH", name: "Lunch" },
  { id: 3, code: "DINNER", name: "Dinner" },
];

function makeContract(overrides: Partial<EligibilityContractInput> = {}): EligibilityContractInput {
  return {
    id: "contract-1",
    startDate: "2026-12-01",
    endDate: "2026-12-31",
    totalAmount: "1500.00",
    status: "ACTIVE",
    mealTypeIds: [2, 3], // Lunch & Dinner
    payments: [{ amount: "1500.00", status: "CONFIRMED" }],
    ...overrides,
  };
}

describe("Pure meal eligibility engine (SRS 9.2)", () => {
  it.each([
    {
      name: "inactive student blocks all meals even with a valid paid contract",
      studentStatus: "INACTIVE" as const,
      serviceDate: "2026-12-15",
      contracts: [makeContract()],
      served: [] as number[],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["STUDENT_INACTIVE", "STUDENT_INACTIVE", "STUDENT_INACTIVE"],
    },
    {
      name: "no contract blocks all meals",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-12-15",
      contracts: [],
      served: [],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["NO_CONTRACT", "NO_CONTRACT", "NO_CONTRACT"],
    },
    {
      name: "draft contract blocks all meals",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-12-15",
      contracts: [makeContract({ status: "DRAFT" })],
      served: [],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["CONTRACT_DRAFT", "CONTRACT_DRAFT", "CONTRACT_DRAFT"],
    },
    {
      name: "suspended contract blocks all meals",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-12-15",
      contracts: [makeContract({ status: "SUSPENDED" })],
      served: [],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["CONTRACT_SUSPENDED", "CONTRACT_SUSPENDED", "CONTRACT_SUSPENDED"],
    },
    {
      name: "cancelled contract blocks all meals",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-12-15",
      contracts: [makeContract({ status: "CANCELLED" })],
      served: [],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["CONTRACT_CANCELLED", "CONTRACT_CANCELLED", "CONTRACT_CANCELLED"],
    },
    {
      name: "before inclusive start_date returns CONTRACT_NOT_STARTED",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-11-30",
      contracts: [makeContract()],
      served: [],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["CONTRACT_NOT_STARTED", "CONTRACT_NOT_STARTED", "CONTRACT_NOT_STARTED"],
    },
    {
      name: "after inclusive end_date returns CONTRACT_EXPIRED",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2027-01-01",
      contracts: [makeContract()],
      served: [],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["CONTRACT_EXPIRED", "CONTRACT_EXPIRED", "CONTRACT_EXPIRED"],
    },
    {
      name: "partial confirmed + pending/failed/refunded payments return CONTRACT_UNPAID",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-12-15",
      contracts: [
        makeContract({
          payments: [
            { amount: "1000.00", status: "CONFIRMED" },
            { amount: "500.00", status: "PENDING" },
            { amount: "500.00", status: "FAILED" },
            { amount: "500.00", status: "REFUNDED" },
          ],
        }),
      ],
      served: [],
      expected: ["UNAVAILABLE", "UNAVAILABLE", "UNAVAILABLE"],
      reasons: ["CONTRACT_UNPAID", "CONTRACT_UNPAID", "CONTRACT_UNPAID"],
    },
    {
      name: "on inclusive start_date with full payment allows included meals only",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-12-01",
      contracts: [makeContract()],
      served: [],
      expected: ["UNAVAILABLE", "AVAILABLE", "AVAILABLE"],
      reasons: ["MEAL_NOT_INCLUDED", "ELIGIBLE", "ELIGIBLE"],
    },
    {
      name: "on inclusive end_date marks served meal as SERVED and keeps other included meal AVAILABLE",
      studentStatus: "ACTIVE" as const,
      serviceDate: "2026-12-31",
      contracts: [makeContract()],
      served: [2], // Lunch served
      expected: ["UNAVAILABLE", "SERVED", "AVAILABLE"],
      reasons: ["MEAL_NOT_INCLUDED", "ALREADY_SERVED", "ELIGIBLE"],
    },
  ])("$name", ({ studentStatus, serviceDate, contracts, served, expected, reasons }) => {
    const result = evaluateStudentEligibility({
      serviceDate,
      studentStatus,
      mealTypes: MEAL_TYPES,
      contracts,
      servedMealTypeIdsToday: new Set(served),
    });

    expect(result.meals.map((m) => m.status)).toEqual(expected);
    expect(result.meals.map((m) => m.reasonCode)).toEqual(reasons);
  });
});
