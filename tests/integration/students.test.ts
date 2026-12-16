import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import {
  deactivateStudent,
  editStudent,
  getStudentDetail,
  listStudents,
  reactivateStudent,
  registerStudent,
} from "@/features/students/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ForbiddenError, NotFoundError } from "@/lib/errors";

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

  it("registers students with unique CAF-formatted numbers even under concurrent requests (AT-01)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);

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
    }
    expect(created[2]?.phone).toBeNull();
  });

  it("updates student name and phone, and preserves history across deactivation and reactivation", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);

    // Attach a meal record to studentA's contractA to verify history survival
    await handle.client.mealRecord.create({
      data: {
        cafeteriaId: fixture.cafeteriaA.id,
        studentId: fixture.studentA.id,
        contractId: fixture.contractA.id,
        mealTypeId: 2,
        serviceDate: new Date("2026-12-15T00:00:00.000Z"),
        servedById: fixture.ownerA.user.id,
      },
    });

    const edited = await editStudent(handle.client, ownerCtx, fixture.studentA.id, {
      fullName: "Alpha Student Updated",
      phone: "+251911223344",
    });
    expect(edited.fullName).toBe("Alpha Student Updated");
    expect(edited.phone).toBe("+251911223344");

    const deactivated = await deactivateStudent(handle.client, ownerCtx, fixture.studentA.id);
    expect(deactivated.status).toBe("INACTIVE");
    expect(deactivated.contractCount).toBe(1);
    expect(deactivated.mealRecordCount).toBe(1);

    const reactivated = await reactivateStudent(handle.client, ownerCtx, fixture.studentA.id);
    expect(reactivated.status).toBe("ACTIVE");
    expect(reactivated.contractCount).toBe(1);
    expect(reactivated.mealRecordCount).toBe(1);
    // Student number never changes or gets reused
    expect(reactivated.studentNumber).toBe(deactivated.studentNumber);
  });

  it("forbids STAFF from registering, reading list, editing, or changing student status (IMPL-01)", async () => {
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);

    await expect(listStudents(handle.client, staffCtx)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      getStudentDetail(handle.client, staffCtx, fixture.studentA.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      registerStudent(handle.client, staffCtx, { fullName: "Blocked" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      editStudent(handle.client, staffCtx, fixture.studentA.id, { fullName: "Blocked" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      deactivateStudent(handle.client, staffCtx, fixture.studentA.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("isolates student reads and writes across cafeterias (AT-12)", async () => {
    const ownerACtx = await requireAuth(handle.client, fixture.ownerA.token);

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
