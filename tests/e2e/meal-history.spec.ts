import { expect, test } from "@playwright/test";

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL ?? "owner@cafeteria.local";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD ?? "ChangeMe123!";

function formatTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());
}

test.describe("Meal history and voiding workflow (360px viewport)", () => {
  test("student & date history -> void with reason -> voided row stays visible -> record replacement", async ({
    page,
  }) => {
    const suffix = Date.now().toString().slice(-6);
    const studentName = `E2E Void ${suffix}`;
    const voidReason = `Wrong student selected ${suffix}`;
    const today = formatTodayIso();

    // 1. Login as OWNER
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill(OWNER_EMAIL);
    await page.getByLabel(/Password/i).fill(OWNER_PASSWORD);
    await page.getByRole("button", { name: /Sign in/i }).click();
    await expect(page).toHaveURL(/\/meal-check$/);

    // 2. Register student
    await page.goto("/students/new");
    await page.getByLabel(/Full name/i).fill(studentName);
    await page.getByRole("button", { name: "Register student" }).click();
    await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/, { timeout: 15_000 });
    const studentUrl = page.url();

    // 3. Create, activate, and pay contract
    await page.getByRole("link", { name: /New contract/i }).click();
    await page.getByLabel(/Start date/i).fill(today);
    await page.getByLabel(/End date/i).fill(today);
    await page.getByLabel(/Total amount/i).fill("500.00");
    await page.getByLabel(/Lunch/i).check();
    await page.getByRole("button", { name: "Create draft contract" }).click();
    await expect(page).toHaveURL(/\/contracts\/[0-9a-f-]+$/, { timeout: 15_000 });

    await page.getByRole("button", { name: "Activate contract" }).click();
    await expect(page.getByRole("button", { name: "Suspend contract" })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByLabel(/Amount/i).fill("500.00");
    await page.getByLabel("Money received (confirm payment now)").check();
    await page.getByRole("button", { name: "Record payment" }).click();
    await expect(page.getByText("Payment recorded and confirmed.")).toBeVisible({
      timeout: 15_000,
    });

    // 4. Record Lunch via /meal-check
    await page.goto("/meal-check");
    const searchInput = page.getByLabel(/Find student by ID or name/i);
    await searchInput.fill(studentName);
    await page.getByRole("button", { name: new RegExp(studentName) }).click();

    const serveLunch = page.getByRole("button", { name: /Serve Lunch/i });
    await expect(serveLunch).toBeEnabled();
    await serveLunch.click();
    await expect(
      page.getByRole("status").filter({ hasText: `Recorded Lunch for ${studentName}` }),
    ).toBeVisible({
      timeout: 15_000,
    });

    // 5. Open student detail -> Meal history -> Void Lunch with reason + confirmation
    await page.goto(studentUrl);
    await expect(page.getByRole("heading", { name: /Meal history/i })).toBeVisible();
    await page.getByRole("button", { name: /^Void meal$/i }).click();
    await page.getByLabel(/Reason for voiding/i).fill(voidReason);
    await page.getByRole("button", { name: /^Confirm void$/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /^Void meal$/i }).click();

    await expect(page.getByText("Voided", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(`Reason: ${voidReason}`)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Void meal$/i })).toHaveCount(0);

    // 6. Verify voided record appears on /meals/history
    await page.getByRole("link", { name: /History by date/i }).click();
    await expect(page).toHaveURL(/\/meals\/history/);
    await expect(page.getByText(studentName)).toBeVisible();
    await expect(page.getByText(`Reason: ${voidReason}`)).toBeVisible();

    // 7. Record replacement Lunch via normal /meal-check eligibility flow
    await page.goto("/meal-check");
    await page.getByLabel(/Find student by ID or name/i).fill(studentName);
    await page.getByRole("button", { name: new RegExp(studentName) }).click();
    const replacementLunch = page.getByRole("button", { name: /Serve Lunch/i });
    await expect(replacementLunch).toBeEnabled();
    await replacementLunch.click();
    await expect(
      page.getByRole("status").filter({ hasText: `Recorded Lunch for ${studentName}` }),
    ).toBeVisible({
      timeout: 15_000,
    });
  });
});
