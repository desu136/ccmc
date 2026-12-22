import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias.js";
import { addStudentBalance } from "../../src/features/balance/service.js";
import {
  deactivateStudent,
  editStudent,
  getStudentDetail,
  listStudents,
  reactivateStudent,
  registerStudent,
} from "../../src/features/students/service.js";
import { requireAuth } from "../../src/middleware/auth.js";
import { createDatabaseHandle, type DatabaseHandle } from "../../src/db/prisma.js";
import { getTestDatabaseUrl } from "../../src/config/env.js";
import { NotFoundError } from "../../src/lib/errors.js";

describe("Student management service (PostgreSQL integration)", () => {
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

  it("registers students with unique CAF-formatted numbers and zero ETB balance concurrently", async () => {
    const ownerCtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    const created = await Promise.all([
      registerStudent(handle.client, ownerCtx, { fullName: "Dawit Mekonnen", phone: "0911111111" }),
      registerStudent(handle.client, ownerCtx, { fullName: "Hanna Tesfaye" }),
      registerStudent(handle.client, ownerCtx, { fullName: "Samuel Bekele", phone: "  " }),
      registerStudent(handle.client, ownerCtx, { fullName: "Makeda Girma" }),
    ]);

    const numbers = new Set(created.map((s) => s.studentNumber));
    expect(numbers.size).toBe(4);
    for (const student of created) {
      expect(student.studentNumber).toMatch(/^CAF-\d{6,}$/);
      expect(student.status).toBe("ACTIVE");
      expect(student.balance).toBe("0.00");
      expect(student.currencyCode).toBe("ETB");
    }
    expect(created[2]?.phone).toBeNull();
  });

  it("updates student info, filters by status, and preserves balance & history across deactivation", async () => {
    const ownerCtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    await addStudentBalance(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      amount: "350.00",
      description: "Initial deposit",
    });

    const edited = await editStudent(handle.client, ownerCtx, fixture.studentA.id, {
      fullName: "Alpha Student Updated",
      phone: "+251911223344",
    });
    expect(edited.fullName).toBe("Alpha Student Updated");
    expect(edited.phone).toBe("+251911223344");
    expect(edited.balance).toBe("350.00");

    const deactivated = await deactivateStudent(handle.client, ownerCtx, fixture.studentA.id);
    expect(deactivated.status).toBe("INACTIVE");
    expect(deactivated.balance).toBe("350.00");
    expect(deactivated.transactionCount).toBe(1);

    const inactiveOnly = await listStudents(handle.client, ownerCtx, { status: "INACTIVE" });
    expect(inactiveOnly.items.map((s) => s.id)).toEqual([fixture.studentA.id]);

    const activeOnly = await listStudents(handle.client, ownerCtx, { status: "ACTIVE" });
    expect(activeOnly.items).toHaveLength(0);

    const reactivated = await reactivateStudent(handle.client, ownerCtx, fixture.studentA.id);
    expect(reactivated.status).toBe("ACTIVE");
    expect(reactivated.balance).toBe("350.00");
    expect(reactivated.transactionCount).toBe(1);
    expect(reactivated.studentNumber).toBe(deactivated.studentNumber);
  });

  it("isolates student reads and writes across cafeterias", async () => {
    const ownerACtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    await expect(
      getStudentDetail(handle.client, ownerACtx, fixture.studentB.id),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      editStudent(handle.client, ownerACtx, fixture.studentB.id, { fullName: "Tamper" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      deactivateStudent(handle.client, ownerACtx, fixture.studentB.id),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
