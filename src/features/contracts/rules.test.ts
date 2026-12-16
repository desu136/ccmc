import { describe, expect, it } from "vitest";
import {
  canTransitionContractStatus,
  isContractExpired,
  isContractWithinDateRange,
} from "@/features/contracts/rules";

describe("Contract date range and state transition rules", () => {
  it("checks inclusive start and end dates (FR-CON-09)", () => {
    expect(isContractWithinDateRange("2026-12-01", "2026-12-31", "2026-11-30")).toBe(false);
    expect(isContractWithinDateRange("2026-12-01", "2026-12-31", "2026-12-01")).toBe(true);
    expect(isContractWithinDateRange("2026-12-01", "2026-12-31", "2026-12-15")).toBe(true);
    expect(isContractWithinDateRange("2026-12-01", "2026-12-31", "2026-12-31")).toBe(true);
    expect(isContractWithinDateRange("2026-12-01", "2026-12-31", "2027-01-01")).toBe(false);
  });

  it("derives expiration only when serviceDate > endDate for ACTIVE or SUSPENDED contracts", () => {
    expect(isContractExpired("ACTIVE", "2026-12-31", "2026-12-31")).toBe(false);
    expect(isContractExpired("ACTIVE", "2026-12-31", "2027-01-01")).toBe(true);
    expect(isContractExpired("SUSPENDED", "2026-12-31", "2027-01-01")).toBe(true);
    expect(isContractExpired("DRAFT", "2026-12-31", "2027-01-01")).toBe(false);
    expect(isContractExpired("CANCELLED", "2026-12-31", "2027-01-01")).toBe(false);
  });

  it("enforces IMPL-04 contract status transitions", () => {
    expect(canTransitionContractStatus("DRAFT", "ACTIVE")).toBe(true);
    expect(canTransitionContractStatus("DRAFT", "CANCELLED")).toBe(true);
    expect(canTransitionContractStatus("DRAFT", "SUSPENDED")).toBe(false);

    expect(canTransitionContractStatus("ACTIVE", "SUSPENDED")).toBe(true);
    expect(canTransitionContractStatus("ACTIVE", "CANCELLED")).toBe(true);
    expect(canTransitionContractStatus("ACTIVE", "DRAFT")).toBe(false);

    expect(canTransitionContractStatus("SUSPENDED", "ACTIVE")).toBe(true);
    expect(canTransitionContractStatus("SUSPENDED", "CANCELLED")).toBe(true);

    expect(canTransitionContractStatus("CANCELLED", "ACTIVE")).toBe(false);
    expect(canTransitionContractStatus("CANCELLED", "SUSPENDED")).toBe(false);
  });
});
