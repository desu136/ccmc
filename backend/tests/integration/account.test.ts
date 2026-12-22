import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture, FIXTURE_PASSWORD } from "./fixtures/two-cafeterias.js";
import {
  changeOwnerPassword,
  getOwnerProfile,
  updateOwnerProfile,
} from "../../src/features/account/service.js";
import { authenticateSessionToken, loginWithPassword } from "../../src/features/auth/service.js";
import { addStudentBalance } from "../../src/features/balance/service.js";
import { requireAuth } from "../../src/middleware/auth.js";
import { createDatabaseHandle, type DatabaseHandle } from "../../src/db/prisma.js";
import { getTestDatabaseUrl } from "../../src/config/env.js";
import { ConflictError, ValidationError } from "../../src/lib/errors.js";

describe("Owner profile and account management (PostgreSQL integration)", () => {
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

  it("reads and updates only the authenticated owner's profile without exposing passwordHash", async () => {
    const ownerACtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    // Record a student balance transaction to verify profile updates never touch balances/ledger
    await addStudentBalance(handle.client, ownerACtx, {
      studentId: fixture.studentA.id,
      amount: "200.00",
      description: "Existing deposit",
    });

    const profile = await getOwnerProfile(handle.client, ownerACtx);
    expect(profile.id).toBe(fixture.ownerA.user.id);
    expect(profile.email).toBe(fixture.ownerA.user.email);
    expect(profile.phone).toBeNull();
    expect(profile.role).toBe("OWNER");
    expect("passwordHash" in profile).toBe(false);

    const updated = await updateOwnerProfile(handle.client, ownerACtx, {
      fullName: "Updated Alpha Owner",
      email: "UPDATED-ALPHA@CAFETERIA.TEST",
      phone: "+251911223344",
    });
    expect(updated.fullName).toBe("Updated Alpha Owner");
    expect(updated.email).toBe("updated-alpha@cafeteria.test");
    expect(updated.phone).toBe("+251911223344");
    expect(updated.role).toBe("OWNER");

    // Duplicate email owned by ownerB is rejected
    await expect(
      updateOwnerProfile(handle.client, ownerACtx, {
        fullName: "Updated Alpha Owner",
        email: fixture.ownerB.user.email.toUpperCase(),
        phone: "",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    // Owner B's account and student balance remain untouched
    const ownerB = await handle.client.user.findUnique({ where: { id: fixture.ownerB.user.id } });
    expect(ownerB?.fullName).toBe("Beta Owner");
    const studentA = await handle.client.student.findUnique({ where: { id: fixture.studentA.id } });
    expect(studentA?.balance.toFixed(2)).toBe("200.00");
  });

  it("changes password, verifies current password, keeps current session, and revokes other sessions", async () => {
    const secondLogin = await loginWithPassword(handle.client, {
      email: fixture.ownerA.user.email,
      password: FIXTURE_PASSWORD,
    });
    expect(secondLogin.ok).toBe(true);
    if (!secondLogin.ok) return;

    const ownerACtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    // Wrong current password rejected
    await expect(
      changeOwnerPassword(handle.client, ownerACtx, {
        currentPassword: "WrongPassword123!",
        newPassword: "NewStrongPassword1!",
        confirmPassword: "NewStrongPassword1!",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    // Valid password change
    const result = await changeOwnerPassword(handle.client, ownerACtx, {
      currentPassword: FIXTURE_PASSWORD,
      newPassword: "NewStrongPassword1!",
      confirmPassword: "NewStrongPassword1!",
    });
    expect(result.ok).toBe(true);
    expect(result.revokedOtherSessions).toBe(1);

    // Current session stays valid, other session is revoked immediately
    const currentSession = await authenticateSessionToken(handle.client, fixture.ownerA.token);
    expect(currentSession).not.toBeNull();
    const otherSession = await authenticateSessionToken(handle.client, secondLogin.token);
    expect(otherSession).toBeNull();

    // Old password fails, new password succeeds
    const oldLogin = await loginWithPassword(handle.client, {
      email: fixture.ownerA.user.email,
      password: FIXTURE_PASSWORD,
    });
    expect(oldLogin.ok).toBe(false);

    const newLogin = await loginWithPassword(handle.client, {
      email: fixture.ownerA.user.email,
      password: "NewStrongPassword1!",
    });
    expect(newLogin.ok).toBe(true);
  });
});
