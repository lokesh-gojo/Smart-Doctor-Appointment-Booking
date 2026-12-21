import { createRealtimeClient } from "@neon/realtime/client";

const realtimeUrl = (import.meta.env.VITE_NEON_REALTIME_URL || "").trim();

export const realtimeClient = realtimeUrl
  ? createRealtimeClient({ url: realtimeUrl })
  : null;
