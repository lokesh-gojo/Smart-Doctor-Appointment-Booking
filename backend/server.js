import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { pathToFileURL } from "url";
import { connectDB } from "./config/db.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";
import authRouter, { userRouter } from "./routes/authRoutes.js";
import publicDoctorRouter, { doctorPanelRouter } from "./routes/doctorRoutes.js";
import appointmentRouter from "./routes/appointmentRoutes.js";
import paymentRouter from "./routes/paymentRoutes.js";
import queueRouter from "./routes/queueRoutes.js";
import adminRouter from "./routes/adminRoutes.js";

export function createApp() {
  const app = express();

  const allowedOrigins = (
    process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:5174"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("CORS policy: origin not allowed"));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many authentication attempts. Please try again later.",
    },
  });
  app.use("/api/auth", authLimiter);

  app.get("/health", (req, res) => {
    res.status(200).json({
      success: true,
      status: "ok",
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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const isMainModule =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const port = Number(process.env.PORT || 4000);
  connectDB()
    .then(async () => {
      if (process.env.USE_IN_MEMORY_DB === "true" && process.env.SEED_ON_BOOT === "true") {
        const { seedDatabase } = await import("./seeds/seedData.js");
        await seedDatabase();
      }
      const app = createApp();
      app.listen(port, () => {
        console.log(`MediQueue API listening on http://localhost:${port}`);
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}
