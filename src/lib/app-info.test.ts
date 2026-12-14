import { describe, expect, it } from "vitest";
import { APP_TITLE, getHealthPayload } from "@/lib/app-info";

describe("getHealthPayload", () => {
  it("returns validated ok status", () => {
    expect(getHealthPayload()).toEqual({
      status: "ok",
      app: APP_TITLE,
    });
  });
});
