import { expect, test } from "@playwright/test";

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL ?? "owner@cafeteria.local";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD ?? "ChangeMe123!";

function getAddisTodayIso(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "12";
  const day = parts.find((p) => p.type === "day")?.value ?? "16";
  return `${year}-${month}-${day}`;
}

test.describe("Meal-check mobile rush workflow (360px viewport)", () => {
  test("search -> select -> record meal -> refresh state -> handle lost connection safely", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const studentName = `E2E Rush Student ${uniqueSuffix}`;
    const todayIso = getAddisTodayIso();

    // 1. Sign in as seeded OWNER
    await page.goto("/login");
    await expect(page.locator('form[data-hydrated="true"]')).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Email").fill(OWNER_EMAIL);
    await page.getByLabel("Password").fill(OWNER_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/meal-check$/, { timeout: 15_000 });

    // 2. Register a student
    await page.goto("/students/new");
    await page.getByLabel("Full name").fill(studentName);
    await page.getByRole("button", { name: "Register student" }).click();
    await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/, { timeout: 15_000 });

    // 3. Create contract covering today with Lunch and Dinner, activate, and pay in full
    await page.getByRole("link", { name: "New contract" }).click();
    await expect(page).toHaveURL(/\/contracts\/new\?studentId=/);

    await page.getByLabel("Start date").fill(todayIso);
    await page.getByLabel("End date").fill(todayIso);
    await page.getByLabel(/Total amount/).fill("1500.00");
    await page.getByLabel("Lunch").check();
    await page.getByLabel("Dinner").check();
    await page.getByRole("button", { name: "Create draft contract" }).click();
    await expect(page).toHaveURL(/\/contracts\/[0-9a-f-]+$/, { timeout: 15_000 });

    await page.getByRole("button", { name: "Activate contract" }).click();
    await expect(page.getByRole("button", { name: "Suspend contract" })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByLabel(/Amount/).fill("1500.00");
    await page.getByLabel("Money received (confirm payment now)").check();
    await page.getByRole("button", { name: "Record payment" }).click();
    await expect(page.getByText("Payment recorded and confirmed.")).toBeVisible({
      timeout: 15_000,
    });

    // 4. Go to /meal-check: search -> select -> record Lunch
    await page.goto("/meal-check");
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const searchInput = page.getByLabel("Find student by ID or name");
    await searchInput.fill(studentName);

    const studentResultButton = page.getByRole("button", { name: new RegExp(studentName) });
    await expect(studentResultButton).toBeVisible({ timeout: 15_000 });
    await studentResultButton.click();

    const serveBreakfast = page.getByRole("button", { name: /Serve Breakfast/i });
    const serveLunch = page.getByRole("button", { name: /Serve Lunch/i });
    const serveDinner = page.getByRole("button", { name: /Serve Dinner/i });

    await expect(serveLunch).toBeEnabled({ timeout: 15_000 });
    await expect(serveDinner).toBeEnabled();
    await expect(serveBreakfast).toBeDisabled();

    // Tap Serve Lunch -> confirm success banner & state refresh to Served
    await serveLunch.click();
    await expect(page.getByRole("status")).toContainText(`Recorded Lunch for ${studentName}`, {
      timeout: 15_000,
    });
    await expect(serveLunch).toBeDisabled();
    await expect(serveLunch).toContainText(/Already served today/i);

    // 5. Simulate lost connection on /api/meals/record while serving Dinner (AT-15)
    await page.route("**/api/meals/record", (route) => route.abort("failed"));
    await serveDinner.click();

    await expect(
      page.getByRole("alert").filter({ hasText: "The meal was NOT confirmed" }),
    ).toBeVisible({
      timeout: 15_000,
    });
    await expect(serveDinner).toBeEnabled();
    await expect(serveDinner).not.toContainText(/Already served today/i);
  });
});
