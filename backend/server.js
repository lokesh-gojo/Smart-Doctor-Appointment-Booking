import "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { pathToFileURL } from "url";
import { functionBaseUrl } from "@neon/env";
import { connectDB } from "./config/db.js";
import { isObjectStorageConfigured } from "./services/storageService.js";
import { isRealtimeConfigured } from "./services/realtimeService.js";
import { notFoundHandler, errorHandler, AppError } from "./middleware/errorHandler.js";
import authRouter, { userRouter } from "./routes/authRoutes.js";
import publicDoctorRouter, { doctorPanelRouter } from "./routes/doctorRoutes.js";
import appointmentRouter from "./routes/appointmentRoutes.js";
import paymentRouter from "./routes/paymentRoutes.js";
import queueRouter from "./routes/queueRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import realtimeRouter from "./routes/realtimeRoutes.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  const allowedOrigins = (
    process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:5174"
  )
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        const normalized = origin ? origin.replace(/\/$/, "") : origin;
        if (!normalized || allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new AppError("CORS policy: origin not allowed", 403));
      },
      credentials: true,
    })
  );
  // Allow up to 5mb JSON for base64 medical report uploads to Neon Object Storage
  app.use(express.json({ limit: "5mb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
    skip: (req) => req.path === "/exchange-handoff",
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many authentication attempts. Please try again later.",
    },
  });
  app.use("/api/auth", authLimiter);

  app.get("/", (_req, res) => {
    res.status(200).json({
      success: true,
      service: "MediQueue API",
      status: "ok",
      health: "/health",
    });
  });

  app.get("/health", (req, res) => {
    let neonFunctionUrl = null;
    try {
      if (process.env.NEON_BRANCH_ID && process.env.NEON_FUNCTION_HOST_SUFFIX) {
        neonFunctionUrl = functionBaseUrl("queue");
      }
    } catch {
      neonFunctionUrl = null;
    }

    res.status(200).json({
      success: true,
      status: "ok",
      database: "neon-lakebase-postgres",
      branch: process.env.NEON_BRANCH || null,
      objectStorageConfigured: isObjectStorageConfigured(),
      realtimeConfigured: isRealtimeConfigured(),
      neonFunctionUrl,
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/users", userRouter);
  app.use("/api/doctors", publicDoctorRouter);
  app.use("/api/doctor", doctorPanelRouter);
  app.use("/api/appointments", appointmentRouter);
  app.use("/api/payments", paymentRouter);
  app.use("/api/queue", queueRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/realtime", realtimeRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

const isMainModule =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule && !process.env.VERCEL) {
  const port = Number(process.env.PORT || 4000);
  connectDB()
    .then(async () => {
      if (process.env.SEED_ON_BOOT === "true") {
        const { seedDatabase } = await import("./seeds/seedData.js");
        await seedDatabase();
      }
      app.listen(port, () => {
        console.log(`MediQueue API listening on http://localhost:${port}`);
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}

export default app;
