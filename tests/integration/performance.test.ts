import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { getStudentEligibility, recordMeal } from "@/features/meals/service";
import { searchStudents } from "@/features/students/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";

function percentile95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil(sorted.length * 0.95) - 1;
  return sorted[Math.max(0, index)] ?? 0;
}

describe("Performance benchmark (NFR-PER-01, NFR-PER-02, AT-14)", () => {
  let handle: DatabaseHandle;
  let fixture: Awaited<ReturnType<typeof seedTwoCafeteriasFixture>>;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    fixture = await seedTwoCafeteriasFixture(handle.client);

    // Seed 5,000 students, active contracts, lunch entitlements, and confirmed payments
    // in Cafeteria A so ID search, eligibility, and meal recording run on a realistic dataset.
    await handle.client.$executeRawUnsafe(
      `
      WITH inserted_students AS (
        INSERT INTO students (id, cafeteria_id, full_name, status, updated_at)
        SELECT
          gen_random_uuid(),
          $1::uuid,
          'Perf Student ' || g::text,
          'ACTIVE'::"StudentStatus",
          now()
        FROM generate_series(1, 5000) AS g
        RETURNING id
      ),
      inserted_contracts AS (
        INSERT INTO contracts (id, cafeteria_id, student_id, start_date, end_date, total_amount, status, created_by, updated_at)
        SELECT
          gen_random_uuid(),
          $1::uuid,
          s.id,
          DATE '2026-12-01',
          DATE '2026-12-31',
          1000.00,
          'ACTIVE'::"ContractStatus",
          $2::uuid,
          now()
        FROM inserted_students s
        RETURNING id
      ),
      inserted_meals AS (
        INSERT INTO contract_meals (contract_id, meal_type_id)
        SELECT c.id, 2
        FROM inserted_contracts c
      )
      INSERT INTO payments (id, cafeteria_id, contract_id, amount, method, status, received_by, paid_at, updated_at)
      SELECT
        gen_random_uuid(),
        $1::uuid,
        c.id,
        1000.00,
        'CASH'::"PaymentMethod",
        'CONFIRMED'::"PaymentStatus",
        $2::uuid,
        now(),
        now()
      FROM inserted_contracts c
      `,
      fixture.cafeteriaA.id,
      fixture.ownerA.user.id,
    );
  }, 30_000);

  afterAll(async () => {
    await handle.disconnect();
  });

  it("achieves p95 < 1000ms for ID search + eligibility and meal recording over 5,000 students", async () => {
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);
    const serviceNow = new Date("2026-12-16T10:00:00.000Z");

    const sampleStudents = await handle.client.student.findMany({
      where: {
        cafeteriaId: fixture.cafeteriaA.id,
        fullName: { startsWith: "Perf Student " },
      },
      take: 40,
      select: { id: true, studentNumber: true },
    });
    expect(sampleStudents).toHaveLength(40);

    const searchLatenciesMs: number[] = [];
    const recordLatenciesMs: number[] = [];

    for (const student of sampleStudents) {
      const idQuery = `CAF-${student.studentNumber.toString().padStart(4, "0")}`;

      const t0 = performance.now();
      const searchResult = await searchStudents(handle.client, staffCtx, { q: idQuery });
      expect(searchResult.items.length).toBeGreaterThanOrEqual(1);
      await getStudentEligibility(handle.client, staffCtx, student.id, serviceNow);
      searchLatenciesMs.push(performance.now() - t0);

      const t1 = performance.now();
      await recordMeal(
        handle.client,
        staffCtx,
        { studentId: student.id, mealTypeId: 2 },
        serviceNow,
      );
      recordLatenciesMs.push(performance.now() - t1);
    }

    const searchP95 = percentile95(searchLatenciesMs);
    const recordP95 = percentile95(recordLatenciesMs);

    console.info(
      JSON.stringify({
        benchmark: "NFR-PER-01/02",
        datasetStudents: 5000,
        samples: sampleStudents.length,
        idSearchPlusEligibilityP95Ms: Math.round(searchP95 * 100) / 100,
        mealRecordP95Ms: Math.round(recordP95 * 100) / 100,
      }),
    );

    expect(searchP95).toBeLessThan(1000);
    expect(recordP95).toBeLessThan(1000);
  }, 30_000);
});
