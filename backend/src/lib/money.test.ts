import { Decimal } from "decimal.js";
import { describe, expect, it } from "vitest";
import {
  addMoney,
  compareMoney,
  formatMoney,
  isMoneyGreaterThanOrEqual,
  parsePositiveMoney,
  subtractMoney,
  sumMoney,
  toDecimal,
  toMoneyString,
} from "./money.js";

describe("money helpers (exact decimal.js boundary, no float numbers)", () => {
  it("avoids classic binary floating-point rounding errors", () => {
    // In IEEE-754 float: 0.1 + 0.2 === 0.30000000000000004
    const total = addMoney("0.1", "0.2");
    expect(toMoneyString(total)).toBe("0.30");
    expect(compareMoney(total, "0.30")).toBe(0);
  });

  it("converts Prisma-Decimal-like objects at the boundary", () => {
    const prismaLikeDecimal = {
      toFixed: (dp = 2) => Number("1250.5").toFixed(dp),
      toString: () => "1250.5",
    };

    const converted = toDecimal(prismaLikeDecimal);
    expect(converted).toBeInstanceOf(Decimal);
    expect(toMoneyString(converted)).toBe("1250.50");
  });

  it("sums installments and checks full contract payment", () => {
    const installments = ["1000.00", "499.99", "0.01"];
    const paid = sumMoney(installments);
    expect(toMoneyString(paid)).toBe("1500.00");
    expect(isMoneyGreaterThanOrEqual(paid, "1500.00")).toBe(true);
    expect(toMoneyString(subtractMoney("1500.00", "1000.25"))).toBe("499.75");
  });

  it("validates strictly positive NUMERIC(12,2) amounts", () => {
    expect(toMoneyString(parsePositiveMoney(" 250.5 "))).toBe("250.50");
    expect(() => parsePositiveMoney("0")).toThrow();
    expect(() => parsePositiveMoney("0.00")).toThrow();
    expect(() => parsePositiveMoney("-10.00")).toThrow();
    expect(() => parsePositiveMoney("10.123")).toThrow();
    expect(() => parsePositiveMoney("abc")).toThrow();
    expect(() => parsePositiveMoney("10000000000.00")).toThrow();
  });

  it("formats currency strings using cafeteria currency code without float conversion", () => {
    expect(formatMoney("1234567.50", "etb")).toBe("ETB 1,234,567.50");
    expect(formatMoney("-45.00", "ETB")).toBe("-ETB 45.00");
    expect(() => formatMoney("10.00", "INVALID")).toThrow();
  });
});
