const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_EMAIL_IP = 5;
const MAX_ATTEMPTS_PER_IP = 20;

interface AttemptRecord {
  count: number;
  resetAt: number;
}

/**
 * In-memory fixed-window login rate limiter keyed by client IP and normalized email.
 * Suitable for single-instance Node.js or per-worker burst throttling.
 */
export class LoginRateLimiter {
  private readonly buckets = new Map<string, AttemptRecord>();

  private isBucketBlocked(key: string, limit: number, nowMs: number): boolean {
    const entry = this.buckets.get(key);
    if (!entry) return false;
    if (nowMs >= entry.resetAt) {
      this.buckets.delete(key);
      return false;
    }
    return entry.count >= limit;
  }

  private incrementBucket(key: string, nowMs: number): void {
    const entry = this.buckets.get(key);
    if (!entry || nowMs >= entry.resetAt) {
      this.buckets.set(key, { count: 1, resetAt: nowMs + WINDOW_MS });
      return;
    }
    entry.count += 1;
  }

  private buildKeys(ip: string, email: string): { ipKey: string; pairKey: string } {
    return {
      ipKey: `ip:${ip}`,
      pairKey: `pair:${ip}:${email.toLowerCase()}`,
    };
  }

  /** Returns true when the IP or (IP, email) pair has exceeded the attempt limit. */
  isBlocked(ip: string, email: string, nowMs: number = Date.now()): boolean {
    const { ipKey, pairKey } = this.buildKeys(ip, email);
    return (
      this.isBucketBlocked(ipKey, MAX_ATTEMPTS_PER_IP, nowMs) ||
      this.isBucketBlocked(pairKey, MAX_ATTEMPTS_PER_EMAIL_IP, nowMs)
    );
  }

  /** Records a failed login attempt for the given IP and email. */
  recordFailure(ip: string, email: string, nowMs: number = Date.now()): void {
    const { ipKey, pairKey } = this.buildKeys(ip, email);
    this.incrementBucket(ipKey, nowMs);
    this.incrementBucket(pairKey, nowMs);
  }

  /** Clears the per-(IP, email) failure counter after a successful login. */
  recordSuccess(ip: string, email: string): void {
    const { pairKey } = this.buildKeys(ip, email);
    this.buckets.delete(pairKey);
  }

  /** Clears all buckets (for tests). */
  reset(): void {
    this.buckets.clear();
  }
}

export const loginRateLimiter = new LoginRateLimiter();
