import { expect, test } from "@playwright/test";

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL ?? "owner@cafeteria.local";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD ?? "ChangeMe123!";

test.describe("Staff account management workflow (360px viewport)", () => {
  test("owner creates, deactivates (ending session), and reactivates staff without self-lockout (FR-AUTH-06)", async ({
    browser,
    page,
  }) => {
    const suffix = Date.now().toString().slice(-6);
    const staffName = `E2E Staff ${suffix}`;
    const staffEmail = `e2e.staff.${suffix}@cafeteria.local`;
    const staffPassword = "StaffPassword123!";

    // 1. Owner signs in and opens /staff
    await page.goto("/login");
    await page.getByLabel("Email").fill(OWNER_EMAIL);
    await page.getByLabel("Password").fill(OWNER_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/meal-check$/);

    await page.goto("/staff");
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
    await expect(page.getByText("Your account")).toBeVisible();

    // 2. Owner creates a new staff account
    await page.getByLabel(/Full name/i).fill(staffName);
    await page.getByLabel(/^Email$/i).fill(staffEmail);
    await page.getByLabel(/Temporary password/i).fill(staffPassword);
    await page.getByRole("button", { name: "Create staff account" }).click();
    await expect(page.getByRole("status")).toContainText(`Staff account created for ${staffName}`, {
      timeout: 15_000,
    });
    await expect(page.getByText(staffEmail)).toBeVisible();

    // 3. Staff signs in using an isolated browser context
    const staffContext = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const staffPage = await staffContext.newPage();
    await staffPage.goto("/login");
    await staffPage.getByLabel("Email").fill(staffEmail);
    await staffPage.getByLabel("Password").fill(staffPassword);
    await staffPage.getByRole("button", { name: "Sign in" }).click();
    await expect(staffPage).toHaveURL(/\/meal-check$/, { timeout: 15_000 });

    // 4. Owner deactivates the staff account -> ends staff session immediately
    const staffRow = page.locator("li", { hasText: staffEmail });
    await staffRow.getByRole("button", { name: "Deactivate" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Deactivate" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: `${staffName} was deactivated` }),
    ).toBeVisible({
      timeout: 15_000,
    });

    await staffPage.goto("/meal-check");
    await expect(staffPage).toHaveURL(/\/login/);

    // 5. Owner reactivates the staff account -> staff can sign in again
    await staffRow.getByRole("button", { name: "Reactivate" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: `${staffName} was reactivated` }),
    ).toBeVisible({
      timeout: 15_000,
    });

    await staffPage.getByLabel("Email").fill(staffEmail);
    await staffPage.getByLabel("Password").fill(staffPassword);
    await staffPage.getByRole("button", { name: "Sign in" }).click();
    await expect(staffPage).toHaveURL(/\/meal-check$/, { timeout: 15_000 });
    await staffContext.close();
  });
});
