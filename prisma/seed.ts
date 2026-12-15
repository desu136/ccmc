import "dotenv/config";
import { createDatabaseHandle } from "../src/lib/db";
import { getServerEnv } from "../src/lib/env";
import { parseSeedConfigFromEnv, seedDatabase } from "./seed-lib";

async function main() {
  const { DATABASE_URL } = getServerEnv();
  const config = parseSeedConfigFromEnv(process.env);
  const handle = createDatabaseHandle(DATABASE_URL);

  try {
    const result = await seedDatabase(handle.client, config);
    console.log(
      `Seeded cafeteria "${result.cafeteria.name}" (${result.cafeteria.id}) and owner ${result.owner.email}`,
    );
  } finally {
    await handle.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error);
  process.exitCode = 1;
});
