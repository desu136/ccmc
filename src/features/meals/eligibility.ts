import type {
  ContractStatus,
  MealTypeCode,
  PaymentStatus,
  StudentStatus,
} from "@/generated/prisma/client";
import { isContractWithinDateRange } from "@/features/contracts/rules";
import { calculatePaymentTotals } from "@/features/payments/calculation";
import { toDecimal, toMoneyString, type MoneyInput } from "@/lib/money";
import { formatDateOnly } from "@/lib/time";

export type MealAvailabilityStatus = "AVAILABLE" | "SERVED" | "UNAVAILABLE";

export type EligibilityReasonCode =
  | "ELIGIBLE"
  | "ALREADY_SERVED"
  | "STUDENT_INACTIVE"
  | "NO_CONTRACT"
  | "CONTRACT_DRAFT"
  | "CONTRACT_SUSPENDED"
  | "CONTRACT_CANCELLED"
  | "CONTRACT_NOT_STARTED"
  | "CONTRACT_EXPIRED"
  | "CONTRACT_UNPAID"
  | "MEAL_NOT_INCLUDED";

export interface EligibilityMealTypeInput {
  id: number;
  code: MealTypeCode;
  name: string;
}

export interface EligibilityContractInput {
  id: string;
  startDate: Date | string;
  endDate: Date | string;
  totalAmount: MoneyInput;
  status: ContractStatus;
  mealTypeIds: readonly number[];
  payments: ReadonlyArray<{ amount: MoneyInput; status: PaymentStatus }>;
}

export interface EvaluateEligibilityInput {
  serviceDate: string;
  studentStatus: StudentStatus;
  mealTypes: ReadonlyArray<EligibilityMealTypeInput>;
  contracts: ReadonlyArray<EligibilityContractInput>;
  servedMealTypeIdsToday: ReadonlySet<number>;
}

export interface MealEligibilityDecision {
  mealTypeId: number;
  code: MealTypeCode;
  name: string;
  status: MealAvailabilityStatus;
  reasonCode: EligibilityReasonCode;
  reasonMessage: string;
}

export interface ContractSummaryForEligibility {
  id: string;
  startDate: string;
  endDate: string;
  status: ContractStatus;
  isExpired: boolean;
  totalAmount: string;
  confirmedTotal: string;
  remainingBalance: string;
  isFullyPaid: boolean;
  includedMealCodes: MealTypeCode[];
}

export interface EligibilityEvaluationResult {
  serviceDate: string;
  applicableContractId: string | null;
  contractSummary: ContractSummaryForEligibility | null;
  meals: MealEligibilityDecision[];
}

const REASON_MESSAGES: Record<EligibilityReasonCode, string> = {
  ELIGIBLE: "Available",
  ALREADY_SERVED: "Already served today",
  STUDENT_INACTIVE: "Student is inactive",
  NO_CONTRACT: "No active contract",
  CONTRACT_DRAFT: "Contract is still a draft",
  CONTRACT_SUSPENDED: "Contract is suspended",
  CONTRACT_CANCELLED: "Contract is cancelled",
  CONTRACT_NOT_STARTED: "Contract has not started yet",
  CONTRACT_EXPIRED: "Contract is expired",
  CONTRACT_UNPAID: "Contract is unpaid or partially paid",
  MEAL_NOT_INCLUDED: "Meal not included in contract",
};

function selectDisplayContract(
  contracts: ReadonlyArray<EligibilityContractInput>,
  serviceDate: string,
): {
  activeContract: EligibilityContractInput | null;
  fallbackContract: EligibilityContractInput | null;
  unavailableReason: EligibilityReasonCode;
} {
  const activeCovering = contracts.find(
    (c) => c.status === "ACTIVE" && isContractWithinDateRange(c.startDate, c.endDate, serviceDate),
  );
  if (activeCovering) {
    return {
      activeContract: activeCovering,
      fallbackContract: activeCovering,
      unavailableReason: "ELIGIBLE",
    };
  }

  const futureActive = contracts.find((c) => {
    const start = typeof c.startDate === "string" ? c.startDate : formatDateOnly(c.startDate);
    return c.status === "ACTIVE" && serviceDate < start;
  });
  if (futureActive) {
    return {
      activeContract: null,
      fallbackContract: futureActive,
      unavailableReason: "CONTRACT_NOT_STARTED",
    };
  }

  const suspendedCovering = contracts.find(
    (c) =>
      c.status === "SUSPENDED" && isContractWithinDateRange(c.startDate, c.endDate, serviceDate),
  );
  if (suspendedCovering) {
    return {
      activeContract: null,
      fallbackContract: suspendedCovering,
      unavailableReason: "CONTRACT_SUSPENDED",
    };
  }

  const expiredActive = contracts.find((c) => {
    const end = typeof c.endDate === "string" ? c.endDate : formatDateOnly(c.endDate);
    return c.status === "ACTIVE" && serviceDate > end;
  });
  if (expiredActive) {
    return {
      activeContract: null,
      fallbackContract: expiredActive,
      unavailableReason: "CONTRACT_EXPIRED",
    };
  }

  const draftContract = contracts.find((c) => c.status === "DRAFT");
  if (draftContract) {
    return {
      activeContract: null,
      fallbackContract: draftContract,
      unavailableReason: "CONTRACT_DRAFT",
    };
  }

  const suspendedAny = contracts.find((c) => c.status === "SUSPENDED");
  if (suspendedAny) {
    return {
      activeContract: null,
      fallbackContract: suspendedAny,
      unavailableReason: "CONTRACT_SUSPENDED",
    };
  }

  const cancelledContract = contracts.find((c) => c.status === "CANCELLED");
  if (cancelledContract) {
    return {
      activeContract: null,
      fallbackContract: cancelledContract,
      unavailableReason: "CONTRACT_CANCELLED",
    };
  }

  return {
    activeContract: null,
    fallbackContract: null,
    unavailableReason: "NO_CONTRACT",
  };
}

function toContractSummary(
  contract: EligibilityContractInput,
  mealTypes: ReadonlyArray<EligibilityMealTypeInput>,
  serviceDate: string,
): ContractSummaryForEligibility {
  const startDate =
    typeof contract.startDate === "string"
      ? contract.startDate
      : formatDateOnly(contract.startDate);
  const endDate =
    typeof contract.endDate === "string" ? contract.endDate : formatDateOnly(contract.endDate);
  const totals = calculatePaymentTotals(contract.totalAmount, contract.payments);
  const includedSet = new Set(contract.mealTypeIds);

  return {
    id: contract.id,
    startDate,
    endDate,
    status: contract.status,
    isExpired:
      (contract.status === "ACTIVE" || contract.status === "SUSPENDED") && serviceDate > endDate,
    totalAmount: toMoneyString(toDecimal(contract.totalAmount)),
    confirmedTotal: totals.confirmedTotal,
    remainingBalance: totals.remainingBalance,
    isFullyPaid: totals.isFullyPaid,
    includedMealCodes: mealTypes.filter((m) => includedSet.has(m.id)).map((m) => m.code),
  };
}

function allUnavailable(
  mealTypes: ReadonlyArray<EligibilityMealTypeInput>,
  reasonCode: EligibilityReasonCode,
): MealEligibilityDecision[] {
  return mealTypes.map((mealType) => ({
    mealTypeId: mealType.id,
    code: mealType.code,
    name: mealType.name,
    status: "UNAVAILABLE",
    reasonCode,
    reasonMessage: REASON_MESSAGES[reasonCode],
  }));
}

/**
 * Pure meal eligibility engine implementing checks 2–6 of SRS Section 9.2 in order
 * (after server authorization and check 1 student-existence in the cafeteria).
 */
export function evaluateStudentEligibility(
  input: EvaluateEligibilityInput,
): EligibilityEvaluationResult {
  const { serviceDate, studentStatus, mealTypes, contracts, servedMealTypeIdsToday } = input;
  const { activeContract, fallbackContract, unavailableReason } = selectDisplayContract(
    contracts,
    serviceDate,
  );
  const contractSummary = fallbackContract
    ? toContractSummary(fallbackContract, mealTypes, serviceDate)
    : null;

  // Check 2: Student must be ACTIVE
  if (studentStatus !== "ACTIVE") {
    return {
      serviceDate,
      applicableContractId: null,
      contractSummary,
      meals: allUnavailable(mealTypes, "STUDENT_INACTIVE"),
    };
  }

  // Check 3: Must have an ACTIVE contract covering the cafeteria-local serviceDate
  if (!activeContract || !contractSummary) {
    return {
      serviceDate,
      applicableContractId: null,
      contractSummary,
      meals: allUnavailable(mealTypes, unavailableReason),
    };
  }

  // Check 4: Confirmed payments must cover the full contract amount
  if (!contractSummary.isFullyPaid) {
    return {
      serviceDate,
      applicableContractId: activeContract.id,
      contractSummary,
      meals: allUnavailable(mealTypes, "CONTRACT_UNPAID"),
    };
  }

  // Checks 5 & 6: Per meal type — included in contract, and not already served today
  const includedMealIds = new Set(activeContract.mealTypeIds);
  const meals: MealEligibilityDecision[] = mealTypes.map((mealType) => {
    if (!includedMealIds.has(mealType.id)) {
      return {
        mealTypeId: mealType.id,
        code: mealType.code,
        name: mealType.name,
        status: "UNAVAILABLE",
        reasonCode: "MEAL_NOT_INCLUDED",
        reasonMessage: REASON_MESSAGES.MEAL_NOT_INCLUDED,
      };
    }

    if (servedMealTypeIdsToday.has(mealType.id)) {
      return {
        mealTypeId: mealType.id,
        code: mealType.code,
        name: mealType.name,
        status: "SERVED",
        reasonCode: "ALREADY_SERVED",
        reasonMessage: REASON_MESSAGES.ALREADY_SERVED,
      };
    }

    return {
      mealTypeId: mealType.id,
      code: mealType.code,
      name: mealType.name,
      status: "AVAILABLE",
      reasonCode: "ELIGIBLE",
      reasonMessage: REASON_MESSAGES.ELIGIBLE,
    };
  });

  return {
    serviceDate,
    applicableContractId: activeContract.id,
    contractSummary,
    meals,
  };
}
