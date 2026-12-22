import cookieParser from "cookie-parser";
import express, { type Express } from "express";
import helmet from "helmet";
import { accountRouter } from "./features/account/routes.js";
import { authRouter } from "./features/auth/routes.js";
import { balanceRouter, transactionsRouter } from "./features/balance/routes.js";
import { dashboardRouter } from "./features/dashboard/routes.js";
import { studentsRouter } from "./features/students/routes.js";
import { getHealthPayload } from "./lib/app-info.js";
import { errorHandler } from "./middleware/error-handler.js";

export interface CreateAppOptions {
  nodeEnv?: "development" | "test" | "production";
  trustProxy?: boolean | number;
}

/** Creates and configures the Express application without binding a port. */
export function createApp(options: CreateAppOptions = {}): Express {
  const nodeEnv = options.nodeEnv ?? (process.env.NODE_ENV === "production" ? "production" : "development");
  const app = express();

  app.disable("x-powered-by");
  if (options.trustProxy !== undefined) {
    app.set("trust proxy", options.trustProxy);
  }

  app.use(
    helmet({
      frameguard: { action: "deny" },
      noSniff: true,
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      xDnsPrefetchControl: { allow: false },
      hsts:
        nodeEnv === "production"
          ? { maxAge: 31536000, includeSubDomains: true }
          : false,
    }),
  );

  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json(getHealthPayload());
  });

  app.use("/api/auth", authRouter);
  app.use("/api/account", accountRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/students", studentsRouter);
  app.use("/api/balance", balanceRouter);
  app.use("/api/transactions", transactionsRouter);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found.", code: "NOT_FOUND" });
  });

  app.use(errorHandler);

  return app;
}
