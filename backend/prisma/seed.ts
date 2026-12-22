import "dotenv/config";
import { getServerEnv } from "../src/config/env.js";
import { createDatabaseHandle } from "../src/db/prisma.js";
import { parseSeedConfigFromArgs, seedDatabase } from "./seed-lib.js";

async function main() {
  const { DATABASE_URL } = getServerEnv();
  const config = parseSeedConfigFromArgs(process.argv.slice(2));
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
