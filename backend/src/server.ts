import "dotenv/config";
import { createApp } from "./app.js";
import { getServerEnv } from "./config/env.js";
import { logServerError } from "./lib/logger.js";

const env = getServerEnv();
const app = createApp({
  nodeEnv: env.NODE_ENV,
  trustProxy: env.TRUST_PROXY,
});

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "info",
      event: "server.started",
      host: env.HOST,
      port: env.PORT,
      env: env.NODE_ENV,
    }),
  );
});

function shutdown(signal: NodeJS.Signals): void {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "info",
      event: "server.shutting_down",
      signal,
    }),
  );

  server.close((err) => {
    if (err) {
      logServerError("server.shutdown_error", err);
      process.exit(1);
    }
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
