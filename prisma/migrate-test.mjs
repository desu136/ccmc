import "dotenv/config";
import { execSync } from "node:child_process";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const devDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL must be set to migrate the test database");
}

if (devDatabaseUrl && devDatabaseUrl.trim() === testDatabaseUrl.trim()) {
  throw new Error("TEST_DATABASE_URL must be distinct from DATABASE_URL");
}

execSync("npx prisma migrate deploy", {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: testDatabaseUrl,
  },
});
