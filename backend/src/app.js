import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import { testConnection } from "./config/database.js";
import { globalLimiter } from "./middleware/rateLimit.middleware.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { ApiError } from "./utils/ApiError.js";
import { ERROR_CODES } from "./constants/errorCodes.js";
import routes from "./routes/index.js";
import { isCloudinaryConfigured } from "./services/cloudinaryService.js";

const app = express();

app.set("trust proxy", 1);

app.disable("x-powered-by");

app.use(
  helmet({
    contentSecurityPolicy: env.isProduction ? undefined : false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (!env.isProduction) return callback(null, true);
      if (env.corsOrigins.includes(origin)) return callback(null, true);

      return callback(
        new ApiError(403, "Origin tidak diizinkan oleh kebijakan CORS.", {
          code: ERROR_CODES.FORBIDDEN,
        }),
      );
    },
    credentials: true,
    exposedHeaders: ["RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset"],
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

if (!env.isProduction && !env.isTest) {
  app.use(morgan("dev"));
}

app.use(globalLimiter);

app.get("/api/health", async (_req, res) => {
  const database = await testConnection();
  res.status(database.ok ? 200 : 503).json({
    status: database.ok ? "ok" : "unavailable",
    database: database.ok ? "connected" : "unavailable",
    mediaStorage: isCloudinaryConfigured() ? "configured" : "unconfigured",
    uptime: Math.round(process.uptime()),
    environment: env.nodeEnv,
  });
});

app.use(env.apiPrefix, routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
