import { expect, test } from "@playwright/test";

test("home page and health endpoint respond cleanly on mobile viewport", async ({ page }) => {
  const notFoundUrls: string[] = [];
  page.on("response", (res) => {
    if (res.status() === 404) {
      notFoundUrls.push(res.url());
    }
  });

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cafeteria Meal Management");
  expect(notFoundUrls).toEqual([]);

  const faviconResponse = await page.request.get("/favicon.ico");
  expect(faviconResponse.status()).toBeLessThan(400);

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);

  const healthResponse = await page.request.get("/api/health");
  expect(healthResponse.status()).toBe(200);
  await expect(healthResponse.json()).resolves.toEqual({
    status: "ok",
    app: "Cafeteria Meal Management",
  });
});
