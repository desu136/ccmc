import { expect, test } from "@playwright/test";

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL ?? "owner@cafeteria.local";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD ?? "ChangeMe123!";
const VIEWPORTS = [320, 375, 390, 430, 768, 1024, 1440];

test.describe("Owner balance management workflow & responsive viewports", () => {
  test("register student -> credit -> reject overdraft -> deduct -> view ledger without overflow", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const studentName = `E2E Balance Student ${uniqueSuffix}`;

    await page.goto("/login");
    await expect(page.locator('form[data-hydrated="true"]')).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Email").fill(OWNER_EMAIL);
    await page.getByLabel("Password").fill(OWNER_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

    // Verify dashboard fits across all required viewports
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Dashboard overflow at ${width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });

    // Register student
    await page.goto("/students/new");
    await page.getByLabel("Full name").fill(studentName);
    await page.getByLabel("Phone number (optional)").fill("0911223344");
    await page.getByRole("button", { name: "Register student" }).click();
    await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/, { timeout: 15_000 });
    await expect(page.getByText("ETB 0.00")).toBeVisible();

    // Add balance (CREDIT)
    await page.getByRole("button", { name: "Add balance" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/Amount/i).fill("500.00");
    await dialog.getByLabel(/Description/i).fill("Initial cash deposit");
    await expect(dialog.getByText("ETB 500.00").last()).toBeVisible();
    await dialog.getByRole("button", { name: "Confirm credit" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Added ETB 500.00" })).toBeVisible({
      timeout: 15_000,
    });

    // Deduct balance (reject overdraft first)
    await page.getByRole("button", { name: "Deduct balance" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/Amount/i).fill("600.00");
    await expect(dialog.getByRole("button", { name: "Confirm deduction" })).toBeDisabled();
    await expect(dialog.getByText(/exceeds available balance/i)).toBeVisible();

    // Valid deduction
    await dialog.getByLabel(/Amount/i).fill("175.50");
    await dialog.getByLabel(/Description/i).fill("Counter charge");
    await expect(dialog.getByText("ETB 324.50")).toBeVisible();
    await dialog.getByRole("button", { name: "Confirm deduction" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Deducted ETB 175.50" }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("ETB 324.50")).toBeVisible();

    // Verify unified transactions page across key viewports
    await page.goto("/transactions");
    await expect(page.getByText(studentName).first()).toBeVisible();
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Transactions overflow at ${width}px`).toBe(false);
    }

    await page.goto("/students");
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Students overflow at ${width}px`).toBe(false);
    }
  });
});
