import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import {
  activateContract,
  cancelContract,
  createDraftContract,
  editDraftContract,
  getContractDetail,
  listContracts,
  suspendContract,
} from "@/features/contracts/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";

describe("Contract management service (PostgreSQL integration)", () => {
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

  it("creates, edits while DRAFT, activates, suspends, resumes, cancels, and derives expiration", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const serviceNow = new Date("2026-12-15T12:00:00.000Z");

    const draft = await createDraftContract(
      handle.client,
      ownerCtx,
      {
        studentId: fixture.studentA.id,
        startDate: "2027-01-01",
        endDate: "2027-01-31",
        totalAmount: "2000.00",
        mealTypeIds: [1, 2],
      },
      serviceNow,
    );
    expect(draft.status).toBe("DRAFT");
    expect(draft.meals.map((m) => m.code)).toEqual(["BREAKFAST", "LUNCH"]);
    expect(draft.isExpired).toBe(false);

    // Edit draft dates, amount, and meals
    const edited = await editDraftContract(
      handle.client,
      ownerCtx,
      draft.id,
      {
        startDate: "2027-01-01",
        endDate: "2027-01-15",
        totalAmount: "1800.00",
        mealTypeIds: [2, 3],
      },
      serviceNow,
    );
    expect(edited.totalAmount).toBe("1800.00");
    expect(edited.meals.map((m) => m.code)).toEqual(["LUNCH", "DINNER"]);

    // Activate, then editing is rejected
    const active = await activateContract(handle.client, ownerCtx, draft.id, serviceNow);
    expect(active.status).toBe("ACTIVE");

    await expect(
      editDraftContract(
        handle.client,
        ownerCtx,
        draft.id,
        {
          startDate: "2027-01-01",
          endDate: "2027-01-15",
          totalAmount: "1900.00",
          mealTypeIds: [2],
        },
        serviceNow,
      ),
    ).rejects.toBeInstanceOf(ConflictError);

    // Derived expiration on inclusive end date vs day after end date
    const onEndDate = await getContractDetail(
      handle.client,
      ownerCtx,
      draft.id,
      new Date("2027-01-15T12:00:00.000Z"),
    );
    expect(onEndDate.isExpired).toBe(false);

    const afterEndDate = await getContractDetail(
      handle.client,
      ownerCtx,
      draft.id,
      new Date("2027-01-16T12:00:00.000Z"),
    );
    expect(afterEndDate.isExpired).toBe(true);

    // Suspend -> Resume -> Cancel (final)
    const suspended = await suspendContract(handle.client, ownerCtx, draft.id, serviceNow);
    expect(suspended.status).toBe("SUSPENDED");

    const resumed = await activateContract(handle.client, ownerCtx, draft.id, serviceNow);
    expect(resumed.status).toBe("ACTIVE");

    const cancelled = await cancelContract(handle.client, ownerCtx, draft.id, serviceNow);
    expect(cancelled.status).toBe("CANCELLED");

    await expect(
      activateContract(handle.client, ownerCtx, draft.id, serviceNow),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("blocks activating a contract without at least one meal type (BR-11)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const draft = await createDraftContract(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      startDate: "2027-02-01",
      endDate: "2027-02-28",
      totalAmount: "1500.00",
      mealTypeIds: [],
    });

    await expect(activateContract(handle.client, ownerCtx, draft.id)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("blocks lowering a DRAFT totalAmount below confirmed + pending payments (IMPL-05)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const draft = await createDraftContract(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      startDate: "2027-02-01",
      endDate: "2027-02-28",
      totalAmount: "2000.00",
      mealTypeIds: [2],
    });

    await handle.client.payment.createMany({
      data: [
        {
          cafeteriaId: fixture.cafeteriaA.id,
          contractId: draft.id,
          amount: "800.00",
          method: "CASH",
          status: "CONFIRMED",
        },
        {
          cafeteriaId: fixture.cafeteriaA.id,
          contractId: draft.id,
          amount: "500.00",
          method: "MOBILE_MONEY",
          status: "PENDING",
        },
      ],
    });

    await expect(
      editDraftContract(handle.client, ownerCtx, draft.id, {
        startDate: "2027-02-01",
        endDate: "2027-02-28",
        totalAmount: "1200.00",
        mealTypeIds: [2],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    const allowedEdit = await editDraftContract(handle.client, ownerCtx, draft.id, {
      startDate: "2027-02-01",
      endDate: "2027-02-28",
      totalAmount: "1300.00",
      mealTypeIds: [2],
    });
    expect(allowedEdit.totalAmount).toBe("1300.00");
  });

  it("allows only one of two simultaneous activations of overlapping contracts (FR-CON-06)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);

    // Note: fixture.contractA covers 2026-12-01..2026-12-31. Test overlapping range in 2027-03.
    const draft1 = await createDraftContract(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      startDate: "2027-03-01",
      endDate: "2027-03-20",
      totalAmount: "1500.00",
      mealTypeIds: [2],
    });
    const draft2 = await createDraftContract(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      startDate: "2027-03-20", // Inclusive boundary overlap on 2027-03-20
      endDate: "2027-03-31",
      totalAmount: "1500.00",
      mealTypeIds: [2],
    });

    const results = await Promise.allSettled([
      activateContract(handle.client, ownerCtx, draft1.id),
      activateContract(handle.client, ownerCtx, draft2.id),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
  });

  it("enforces OWNER-only permissions and cross-cafeteria isolation (IMPL-01, AT-12)", async () => {
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);
    const ownerACtx = await requireAuth(handle.client, fixture.ownerA.token);

    await expect(listContracts(handle.client, staffCtx)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      getContractDetail(handle.client, staffCtx, fixture.contractA.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      createDraftContract(handle.client, staffCtx, {
        studentId: fixture.studentA.id,
        startDate: "2027-04-01",
        endDate: "2027-04-30",
        totalAmount: "1000.00",
        mealTypeIds: [2],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Cross-cafeteria access fails as NotFoundError
    await expect(
      getContractDetail(handle.client, ownerACtx, fixture.contractB.id),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      createDraftContract(handle.client, ownerACtx, {
        studentId: fixture.studentB.id,
        startDate: "2027-04-01",
        endDate: "2027-04-30",
        totalAmount: "1000.00",
        mealTypeIds: [2],
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
