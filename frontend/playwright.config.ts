import { defineConfig, devices } from "@playwright/test";

const backendPort = Number(process.env.BACKEND_PORT ?? 4000);
const frontendPort = Number(process.env.FRONTEND_PORT ?? 3100);
const backendUrl = `http://127.0.0.1:${backendPort}`;
const frontendUrl = `http://127.0.0.1:${frontendPort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "list",
  use: {
    baseURL: frontendUrl,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 360, height: 800 },
      },
    },
  ],
  webServer: [
    {
      command: "npm run start --workspace=@cafeteria/backend",
      cwd: "..",
      url: `${backendUrl}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        PORT: String(backendPort),
        HOST: "127.0.0.1",
        NODE_ENV: process.env.NODE_ENV ?? "production",
        DATABASE_URL: process.env.DATABASE_URL ?? "",
      },
    },
    {
      command: `npm run start -- --hostname 127.0.0.1 --port ${frontendPort}`,
      url: frontendUrl,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        BACKEND_INTERNAL_URL: backendUrl,
      },
    },
  ],
});
