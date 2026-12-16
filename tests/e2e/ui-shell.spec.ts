import { expect, test } from "@playwright/test";

test.describe("Mobile-first UI shell (360px viewport)", () => {
  test("login screen has >= 44px touch targets, no horizontal overflow, and keyboard navigation", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.locator('form[data-hydrated="true"]')).toBeVisible({ timeout: 15_000 });

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const emailInput = page.getByLabel("Email");
    const passwordInput = page.getByLabel("Password");
    const submitButton = page.getByRole("button", { name: "Sign in" });

    for (const locator of [emailInput, passwordInput, submitButton]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // Keyboard navigation across form fields and submit
    await emailInput.focus();
    await expect(emailInput).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(passwordInput).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(submitButton).toBeFocused();

    // Submitting empty form via Enter displays visible validation feedback
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: /Email is required/i })).toBeVisible();
  });

  test("protected app routes redirect unauthenticated users to /login without overflow", async ({
    page,
  }) => {
    for (const route of ["/meal-check", "/students", "/reports/daily", "/staff"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login$/);

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasHorizontalOverflow).toBe(false);
    }
  });
});
