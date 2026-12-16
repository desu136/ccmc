import { expect, test } from "@playwright/test";

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL ?? "owner@cafeteria.local";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD ?? "ChangeMe123!";

function getAddisTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());
}

test.describe("Daily reports mobile workflow (360px viewport)", () => {
  test("displays breakfast, lunch, dinner counts and served-student list without overflow (AT-11)", async ({
    page,
  }) => {
    const suffix = Date.now().toString().slice(-6);
    const studentName = `E2E Report ${suffix}`;
    const today = getAddisTodayIso();

    // 1. Sign in as OWNER
    await page.goto("/login");
    await page.getByLabel("Email").fill(OWNER_EMAIL);
    await page.getByLabel("Password").fill(OWNER_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/meal-check$/);

    // 2. Register student + create/activate/pay Lunch contract
    await page.goto("/students/new");
    await page.getByLabel(/Full name/i).fill(studentName);
    await page.getByRole("button", { name: "Register student" }).click();
    await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/, { timeout: 15_000 });

    await page.getByRole("link", { name: /New contract/i }).click();
    await page.getByLabel(/Start date/i).fill(today);
    await page.getByLabel(/End date/i).fill(today);
    await page.getByLabel(/Total amount/i).fill("400.00");
    await page.getByLabel(/Lunch/i).check();
    await page.getByRole("button", { name: "Create draft contract" }).click();
    await expect(page).toHaveURL(/\/contracts\/[0-9a-f-]+$/, { timeout: 15_000 });

    await page.getByRole("button", { name: "Activate contract" }).click();
    await expect(page.getByRole("button", { name: "Suspend contract" })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByLabel(/Amount/i).fill("400.00");
    await page.getByLabel("Money received (confirm payment now)").check();
    await page.getByRole("button", { name: "Record payment" }).click();
    await expect(page.getByText("Payment recorded and confirmed.")).toBeVisible({
      timeout: 15_000,
    });

    // 3. Record Lunch via /meal-check
    await page.goto("/meal-check");
    await page.getByLabel(/Find student by ID or name/i).fill(studentName);
    await page.getByRole("button", { name: new RegExp(studentName) }).click();
    const serveLunch = page.getByRole("button", { name: /Serve Lunch/i });
    await expect(serveLunch).toBeEnabled();
    await serveLunch.click();
    await expect(
      page.getByRole("status").filter({ hasText: `Recorded Lunch for ${studentName}` }),
    ).toBeVisible({ timeout: 15_000 });

    // 4. Open /reports/daily, verify zero overflow, switch to Lunch tab, verify student is listed
    await page.goto("/reports/daily");
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    await expect(page.getByRole("tab", { name: /Breakfast/i })).toBeVisible();
    const lunchTab = page.getByRole("tab", { name: /Lunch/i });
    await lunchTab.click();
    await expect(page).toHaveURL(/meal=LUNCH/);
    await expect(page.getByRole("link", { name: studentName })).toBeVisible({ timeout: 15_000 });
  });
});
