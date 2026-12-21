import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: false,
  functions: {
    queue: {
      name: "MediQueue Live Queue API",
      source: "./functions/queue/index.ts",
    },
  },
  buckets: {
    uploads: { access: "private" },
  },
  preview: {
    realtime: {
      allowedOrigins: [
        "http://localhost:5173",
        "http://localhost:5174",
        "https://smart-doctor-appointment-booking-fr.vercel.app",
      ],
    },
  },
  branch: (branch) => {
    if (branch.isDefault) {
      return {};
    }
    if (!branch.exists) {
      return { ttl: "7d" };
    }
    return {};
  },
});
