import { expect, test } from "@playwright/test";

test.describe("Security headers and unauthenticated API guards", () => {
  test("sets required security headers and omits X-Powered-By", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);

    const headers = response.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("rejects unauthenticated and cross-origin API calls with safe JSON errors", async ({
    request,
  }) => {
    const searchRes = await request.get("/api/students/search?q=CAF");
    expect(searchRes.status()).toBe(401);
    const searchBody = await searchRes.json();
    expect(searchBody.code).toBe("UNAUTHENTICATED");

    const dashboardRes = await request.get("/api/dashboard");
    expect(dashboardRes.status()).toBe(401);

    const creditRes = await request.post("/api/balance/credit", {
      headers: { Origin: "https://evil.example" },
      data: { studentId: "11111111-1111-4111-8111-111111111111", amount: "100.00" },
    });
    expect(creditRes.status()).toBe(403);

    const debitRes = await request.post("/api/balance/debit", {
      headers: { Origin: "https://evil.example" },
      data: { studentId: "11111111-1111-4111-8111-111111111111", amount: "50.00" },
    });
    expect(debitRes.status()).toBe(403);
  });

  test("persists session cookie over plain HTTP, survives refresh, and clears on logout", async ({
    page,
  }) => {
    const email = process.env.SEED_OWNER_EMAIL ?? "owner@cafeteria.local";
    const password = process.env.SEED_OWNER_PASSWORD ?? "ChangeMe123!";

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find((c) => c.name === "cafeteria_session");
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(sessionCookie?.secure).toBe(false);
    expect(sessionCookie?.sameSite).toBe("Lax");

    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/students");
    await expect(page).toHaveURL(/\/students$/);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });
});
