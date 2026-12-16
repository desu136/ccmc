import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ForbiddenError, NotFoundError, UnauthenticatedError } from "@/lib/errors";
import { assertTenantRecord, scopeWhereByCafeteria } from "@/lib/tenant";

describe("Authorization guard and tenant isolation (PostgreSQL integration)", () => {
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

  it("rejects missing or invalid session tokens with UnauthenticatedError", async () => {
    await expect(requireAuth(handle.client, undefined, "meals:record")).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(requireAuth(handle.client, "forged-token", "meals:record")).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("returns typed AuthContext for valid OWNER and STAFF sessions and enforces role permissions", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token, "staff:manage");
    expect(ownerCtx.user.id).toBe(fixture.ownerA.user.id);
    expect(ownerCtx.cafeteria.id).toBe(fixture.cafeteriaA.id);
    expect(ownerCtx.role).toBe("OWNER");

    const staffMealCtx = await requireAuth(handle.client, fixture.staffA.token, "meals:record");
    expect(staffMealCtx.user.id).toBe(fixture.staffA.user.id);
    expect(staffMealCtx.cafeteria.id).toBe(fixture.cafeteriaA.id);
    expect(staffMealCtx.role).toBe("STAFF");

    const ownerOnlyPermissions = [
      "students:write",
      "contracts:write",
      "payments:write",
      "payments:refund",
      "meals:void",
      "reports:daily",
      "staff:manage",
    ] as const;

    for (const permission of ownerOnlyPermissions) {
      await expect(
        requireAuth(handle.client, fixture.staffA.token, permission),
      ).rejects.toBeInstanceOf(ForbiddenError);
    }
  });

  it("blocks cross-cafeteria reads and writes via cafeteria-scoped repository conventions (AT-12)", async () => {
    const ctxA = await requireAuth(handle.client, fixture.ownerA.token, "students:read");

    // Own cafeteria student is found
    const ownStudent = assertTenantRecord(
      await handle.client.student.findFirst({
        where: scopeWhereByCafeteria(ctxA, { id: fixture.studentA.id }),
      }),
    );
    expect(ownStudent.id).toBe(fixture.studentA.id);

    // Cafeteria B student behaves identically to "not found" when queried under Cafeteria A context
    const crossTenantStudent = await handle.client.student.findFirst({
      where: scopeWhereByCafeteria(ctxA, { id: fixture.studentB.id }),
    });
    expect(() => assertTenantRecord(crossTenantStudent)).toThrow(NotFoundError);

    // Cafeteria B contract behaves identically to "not found" when queried under Cafeteria A context
    const crossTenantContract = await handle.client.contract.findFirst({
      where: scopeWhereByCafeteria(ctxA, { id: fixture.contractB.id }),
    });
    expect(() => assertTenantRecord(crossTenantContract)).toThrow(NotFoundError);

    // Scoped update targeting Cafeteria B's student affects 0 rows
    const updateResult = await handle.client.student.updateMany({
      where: scopeWhereByCafeteria(ctxA, { id: fixture.studentB.id }),
      data: { fullName: "Tampered Name" },
    });
    expect(updateResult.count).toBe(0);

    const unchangedStudentB = await handle.client.student.findUnique({
      where: { id: fixture.studentB.id },
    });
    expect(unchangedStudentB?.fullName).toBe("Beta Student");
  });
});
