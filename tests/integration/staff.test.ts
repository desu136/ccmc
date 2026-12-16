import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { loginWithPassword } from "@/features/auth/service";
import {
  createStaffAccount,
  deactivateStaffAccount,
  listStaffAccounts,
  reactivateStaffAccount,
} from "@/features/staff/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ConflictError, ForbiddenError, NotFoundError, UnauthenticatedError } from "@/lib/errors";

describe("Staff account management service (PostgreSQL integration)", () => {
  let handle: DatabaseHandle;
  let fixture: Awaited<ReturnType<typeof seedTwoCafeteriasFixture>>;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    fixture = await seedTwoCafeteriasFixture(handle.client);
  });

  afterAll(async () => {
    await handle.disconnect();
  });

  it("creates, lists, deactivates (ending sessions), and reactivates staff accounts (FR-AUTH-06)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);

    // STAFF cannot manage staff accounts (IMPL-01)
    await expect(listStaffAccounts(handle.client, staffCtx)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      createStaffAccount(handle.client, staffCtx, {
        fullName: "Blocked",
        email: "blocked@cafeteria.local",
        password: "Password123!",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Owner creates a new STAFF account
    const created = await createStaffAccount(handle.client, ownerCtx, {
      fullName: "New Staff",
      email: "new.staff@cafeteria.local",
      password: "Password123!",
    });
    expect(created.role).toBe("STAFF");
    expect(created.isActive).toBe(true);

    // Duplicate email rejected
    await expect(
      createStaffAccount(handle.client, ownerCtx, {
        fullName: "Duplicate Staff",
        email: "NEW.STAFF@cafeteria.local",
        password: "Password123!",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    // New staff can sign in and hold an active session
    const loginResult = await loginWithPassword(handle.client, {
      email: "new.staff@cafeteria.local",
      password: "Password123!",
    });
    expect(loginResult.ok).toBe(true);
    if (!loginResult.ok) throw new Error("Expected staff login to succeed");

    const newStaffCtx = await requireAuth(handle.client, loginResult.token);
    expect(newStaffCtx.user.id).toBe(created.userId);

    // Deactivating ends their sessions immediately
    const deactivated = await deactivateStaffAccount(handle.client, ownerCtx, created.userId);
    expect(deactivated.isActive).toBe(false);

    await expect(requireAuth(handle.client, loginResult.token)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    const blockedLogin = await loginWithPassword(handle.client, {
      email: "new.staff@cafeteria.local",
      password: "Password123!",
    });
    expect(blockedLogin.ok).toBe(false);

    // Reactivating allows sign-in again
    const reactivated = await reactivateStaffAccount(handle.client, ownerCtx, created.userId);
    expect(reactivated.isActive).toBe(true);

    const secondLogin = await loginWithPassword(handle.client, {
      email: "new.staff@cafeteria.local",
      password: "Password123!",
    });
    expect(secondLogin.ok).toBe(true);
    if (!secondLogin.ok) throw new Error("Expected reactivated staff login to succeed");
    expect(secondLogin.role).toBe("STAFF");
  });

  it("prevents owners from locking themselves out and enforces tenant isolation (FR-AUTH-06, AT-12)", async () => {
    const ownerACtx = await requireAuth(handle.client, fixture.ownerA.token);
    const ownerBCtx = await requireAuth(handle.client, fixture.ownerB.token);

    // Owner cannot deactivate self
    await expect(
      deactivateStaffAccount(handle.client, ownerACtx, ownerACtx.user.id),
    ).rejects.toBeInstanceOf(ConflictError);

    // Cross-cafeteria deactivate/reactivate behaves as NotFoundError
    await expect(
      deactivateStaffAccount(handle.client, ownerBCtx, fixture.staffA.user.id),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      reactivateStaffAccount(handle.client, ownerBCtx, fixture.staffA.user.id),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
