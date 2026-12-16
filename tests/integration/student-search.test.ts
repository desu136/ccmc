import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { formatStudentNumber } from "@/features/students/format";
import { registerStudent, searchStudents } from "@/features/students/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";

function collectPlanNodeTypes(node: Record<string, unknown>, out: string[] = []): string[] {
  if (typeof node["Node Type"] === "string") {
    out.push(node["Node Type"]);
  }
  if (typeof node["Index Name"] === "string") {
    out.push(`Index:${node["Index Name"]}`);
  }
  if (Array.isArray(node.Plans)) {
    for (const child of node.Plans) {
      if (child && typeof child === "object") {
        collectPlanNodeTypes(child as Record<string, unknown>, out);
      }
    }
  }
  return out;
}

describe("Student search service and index query plans (PostgreSQL integration)", () => {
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

  it("prioritizes exact ID matches (CAF-, zero-padded, or bare number) ahead of name matches", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);

    const target = await registerStudent(handle.client, ownerCtx, {
      fullName: "Abebe Bikila",
    });
    const rawNum = target.studentNumber.replace("CAF-", "").replace(/^0+/, "");

    // Create another student whose name contains that numeric string
    await registerStudent(handle.client, ownerCtx, {
      fullName: `Room ${rawNum} Student`,
    });

    for (const query of [target.studentNumber, target.studentNumber.toLowerCase(), rawNum]) {
      const result = await searchStudents(handle.client, staffCtx, { q: query });
      expect(result.items.length).toBeGreaterThanOrEqual(1);
      expect(result.items[0]?.id).toBe(target.id);
    }
  });

  it("supports paginated partial name search and enforces tenant isolation (AT-02, AT-12)", async () => {
    const ownerACtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffACtx = await requireAuth(handle.client, fixture.staffA.token);
    const ownerBCtx = await requireAuth(handle.client, fixture.ownerB.token);

    for (let i = 1; i <= 15; i += 1) {
      await registerStudent(handle.client, ownerACtx, {
        fullName: `Selamawit Test ${String(i).padStart(2, "0")}`,
      });
    }
    await registerStudent(handle.client, ownerBCtx, {
      fullName: "Selamawit Other Cafeteria",
    });

    const page1 = await searchStudents(handle.client, staffACtx, {
      q: "selamawit",
      page: 1,
      pageSize: 10,
    });
    expect(page1.items).toHaveLength(10);
    expect(page1.total).toBe(15);
    expect(page1.hasMore).toBe(true);

    const page2 = await searchStudents(handle.client, staffACtx, {
      q: "selamawit",
      page: 2,
      pageSize: 10,
    });
    expect(page2.items).toHaveLength(5);
    expect(page2.total).toBe(15);
    expect(page2.hasMore).toBe(false);

    // None of Cafeteria B's students appear
    const allIds = [...page1.items, ...page2.items].map((s) => s.fullName);
    expect(allIds).not.toContain("Selamawit Other Cafeteria");

    // No match returns empty list
    const empty = await searchStudents(handle.client, staffACtx, { q: "NonExistentNameXYZ" });
    expect(empty.items).toEqual([]);
    expect(empty.total).toBe(0);
    expect(empty.hasMore).toBe(false);
  });

  it("uses PostgreSQL indexes on a dataset of 10,000 students for both ID and partial name queries", async () => {
    // Bulk-insert 10,000 students into Cafeteria A
    await handle.client.$executeRaw`
      INSERT INTO students (id, cafeteria_id, full_name, status, updated_at)
      SELECT
        gen_random_uuid(),
        ${fixture.cafeteriaA.id}::uuid,
        CASE
          WHEN g = 5000 THEN 'Zewdu Kebede'
          ELSE 'Student Person ' || g::text
        END,
        'ACTIVE'::"StudentStatus",
        NOW()
      FROM generate_series(1, 10000) AS g
    `;
    await handle.client.$executeRawUnsafe("VACUUM ANALYZE students");

    const target = await handle.client.student.findFirstOrThrow({
      where: { cafeteriaId: fixture.cafeteriaA.id, fullName: "Zewdu Kebede" },
    });

    // 1. Verify exact ID lookup query plan uses the unique (cafeteria_id, student_number) index
    const idPlanRows = await handle.client.$queryRawUnsafe<Array<{ "QUERY PLAN": unknown }>>(`
      EXPLAIN (FORMAT JSON)
      SELECT id, student_number, full_name, phone, status
      FROM students
      WHERE cafeteria_id = '${fixture.cafeteriaA.id}'::uuid
        AND student_number = ${target.studentNumber.toString()}
    `);
    const idPlan = (idPlanRows[0]?.["QUERY PLAN"] as Array<{ Plan: Record<string, unknown> }>)[0]
      ?.Plan;
    expect(idPlan).toBeDefined();
    const idNodes = collectPlanNodeTypes(idPlan!);
    expect(idNodes.some((n) => n.includes("Index"))).toBe(true);
    expect(idNodes).not.toContain("Seq Scan");

    // 2. Verify partial name ILIKE query plan uses the pg_trgm GIN index
    const namePlanRows = await handle.client.$queryRawUnsafe<Array<{ "QUERY PLAN": unknown }>>(`
      EXPLAIN (FORMAT JSON)
      SELECT id, student_number, full_name, phone, status
      FROM students
      WHERE cafeteria_id = '${fixture.cafeteriaA.id}'::uuid
        AND full_name ILIKE '%Zewdu%'
      ORDER BY full_name ASC, student_number ASC
      LIMIT 10 OFFSET 0
    `);
    const namePlan = (
      namePlanRows[0]?.["QUERY PLAN"] as Array<{ Plan: Record<string, unknown> }>
    )[0]?.Plan;
    expect(namePlan).toBeDefined();
    const nameNodes = collectPlanNodeTypes(namePlan!);
    expect(nameNodes).toContain("Index:students_full_name_trgm_idx");
    expect(nameNodes).not.toContain("Seq Scan");

    // Verify service returns the match cleanly
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);
    const idSearchResult = await searchStudents(handle.client, staffCtx, {
      q: formatStudentNumber(target.studentNumber),
    });
    expect(idSearchResult.items[0]?.id).toBe(target.id);

    const nameSearchResult = await searchStudents(handle.client, staffCtx, { q: "Zewdu" });
    expect(nameSearchResult.items[0]?.id).toBe(target.id);
  });
});
