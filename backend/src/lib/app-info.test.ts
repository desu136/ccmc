import { describe, expect, it } from "vitest";
import { APP_TITLE, getHealthPayload } from "./app-info.js";

describe("app-info", () => {
  it("returns validated health payload", () => {
    expect(getHealthPayload()).toEqual({ status: "ok", app: APP_TITLE });
  });
});
