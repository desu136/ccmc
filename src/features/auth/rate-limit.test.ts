import { describe, expect, it } from "vitest";
import { LoginRateLimiter } from "@/features/auth/rate-limit";

describe("LoginRateLimiter", () => {
  it("blocks after 5 failures for the same IP and email, and resets after window or success", () => {
    const limiter = new LoginRateLimiter();
    const start = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      expect(limiter.isBlocked("192.0.2.1", "user@example.com", start)).toBe(false);
      limiter.recordFailure("192.0.2.1", "user@example.com", start);
    }

    expect(limiter.isBlocked("192.0.2.1", "user@example.com", start + 1_000)).toBe(true);
    // Different email from same IP is still allowed until IP limit (20)
    expect(limiter.isBlocked("192.0.2.1", "other@example.com", start + 1_000)).toBe(false);

    // Window expiry unblocks
    expect(limiter.isBlocked("192.0.2.1", "user@example.com", start + 15 * 60 * 1000)).toBe(false);

    // Success clears pair bucket
    for (let i = 0; i < 5; i += 1) {
      limiter.recordFailure("192.0.2.2", "a@example.com", start);
    }
    expect(limiter.isBlocked("192.0.2.2", "a@example.com", start)).toBe(true);
    limiter.recordSuccess("192.0.2.2", "a@example.com");
    expect(limiter.isBlocked("192.0.2.2", "a@example.com", start)).toBe(false);
  });
});
