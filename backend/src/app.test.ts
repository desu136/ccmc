import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { requireSameOrigin } from "./middleware/csrf.js";

describe("Express backend foundation", () => {
  it("returns ok health payload with security headers", async () => {
    const app = createApp({ nodeEnv: "test" });
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      app: "Cafeteria Meal Management",
    });
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(res.headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
  });

  it("returns safe JSON 404 for unknown API routes", async () => {
    const app = createApp({ nodeEnv: "test" });
    const res = await request(app).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found.", code: "NOT_FOUND" });
  });

  it("rejects cross-origin mutating requests in requireSameOrigin middleware", async () => {
    const app = createApp({ nodeEnv: "test" });
    app.post("/test-csrf", requireSameOrigin, (_req, res) => {
      res.status(200).json({ ok: true });
    });

    const denied = await request(app)
      .post("/test-csrf")
      .set("Host", "app.example.com")
      .set("Origin", "https://evil.example.com");
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("FORBIDDEN");

    const allowed = await request(app)
      .post("/test-csrf")
      .set("Host", "app.example.com")
      .set("Origin", "https://app.example.com");
    expect(allowed.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true });
  });

  it("mounts all protected REST routes and rejects unauthenticated requests", async () => {
    const app = createApp({ nodeEnv: "test" });

    const me = await request(app).get("/api/auth/me");
    expect(me.status).toBe(401);
    expect(me.body.code).toBe("UNAUTHENTICATED");

    const loginCsrf = await request(app).post("/api/auth/login").send({ email: "a@b.com", password: "x" });
    expect(loginCsrf.status).toBe(403);
    expect(loginCsrf.body.code).toBe("FORBIDDEN");
  });
});
