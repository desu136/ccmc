import { expect, test } from "@playwright/test";

test.describe("Security headers and unauthenticated API guards (NFR-SEC-01..08)", () => {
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

    const recordRes = await request.post("/api/meals/record", {
      headers: { Origin: "https://evil.example" },
      data: { studentId: "11111111-1111-4111-8111-111111111111", mealTypeId: 1 },
    });
    expect(recordRes.status()).toBe(403);
  });
});
