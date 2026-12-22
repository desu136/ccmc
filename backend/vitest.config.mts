import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false,
    env: {
      TZ: "UTC",
    },
    include: ["src/**/*.test.ts", "tests/integration/**/*.test.ts"],
  },
});
