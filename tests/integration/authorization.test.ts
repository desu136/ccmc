import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { NotFoundError, UnauthenticatedError } from "@/lib/errors";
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
    await expect(requireAuth(handle.client, undefined, "balance:debit")).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(
      requireAuth(handle.client, "forged-token", "balance:debit"),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("returns typed AuthContext for valid OWNER sessions and enforces permissions", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token, "dashboard:read");
    expect(ownerCtx.user.id).toBe(fixture.ownerA.user.id);
    expect(ownerCtx.cafeteria.id).toBe(fixture.cafeteriaA.id);
    expect(ownerCtx.role).toBe("OWNER");
  });

  it("blocks cross-cafeteria reads and writes via cafeteria-scoped repository conventions", async () => {
    const ctxA = await requireAuth(handle.client, fixture.ownerA.token, "students:read");

    const ownStudent = assertTenantRecord(
      await handle.client.student.findFirst({
        where: scopeWhereByCafeteria(ctxA, { id: fixture.studentA.id }),
      }),
    );
    expect(ownStudent.id).toBe(fixture.studentA.id);

    const crossTenantStudent = await handle.client.student.findFirst({
      where: scopeWhereByCafeteria(ctxA, { id: fixture.studentB.id }),
    });
    expect(() => assertTenantRecord(crossTenantStudent)).toThrow(NotFoundError);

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
