import { createRealtime, pgParam, rawSql } from "@neon/realtime/server";

let cachedSealServer = null;

export function getDatabaseName() {
  const connStr = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || "";
  if (!connStr) return "neondb";
  try {
    const parsed = new URL(connStr);
    const dbName = parsed.pathname.replace(/^\//, "").trim();
    return dbName || "neondb";
  } catch {
    return "neondb";
  }
}

export function isRealtimeConfigured() {
  return Boolean(
    process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET
  );
}

export function getRealtimeSealServer() {
  if (!process.env.NEON_REALTIME_SECRET) {
    throw new Error("NEON_REALTIME_SECRET is missing");
  }
  if (!cachedSealServer) {
    cachedSealServer = createRealtime({
      secret: process.env.NEON_REALTIME_SECRET,
      db: getDatabaseName(),
      debugMode: process.env.NODE_ENV !== "production",
    });
  }
  return cachedSealServer;
}

export function createDirectRealtimeClient() {
  if (!isRealtimeConfigured()) {
    throw new Error("NEON_REALTIME_URL and NEON_REALTIME_SECRET are required");
  }
  return createRealtime({
    url: process.env.NEON_REALTIME_URL,
    secret: process.env.NEON_REALTIME_SECRET,
    db: getDatabaseName(),
    debugMode: process.env.NODE_ENV !== "production",
  });
}

export function announcementsLiveQuery(doctorId, slotDate) {
  return rawSql(
    `SELECT id, doctor_id, slot_date, title, message, level, created_by_role, created_at
     FROM queue_announcements
     WHERE doctor_id = $1 AND slot_date = $2
     ORDER BY created_at DESC
     LIMIT 20`,
    [pgParam.text("uuid", doctorId), slotDate]
  );
}

export async function sealAnnouncementsQuery(doctorId, slotDate) {
  const server = getRealtimeSealServer();
  return server.seal({
    query: announcementsLiveQuery(doctorId, slotDate),
  });
}

export function patientNotificationsLiveQuery(patientId) {
  return rawSql(
    `SELECT id, patient_id, appointment_id, doctor_id, slot_date, token_number,
            event_type, title, message, is_read, created_at
     FROM token_notifications
     WHERE patient_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [pgParam.text("uuid", patientId)]
  );
}

export async function sealPatientNotificationsQuery(patientId) {
  const server = getRealtimeSealServer();
  return server.seal({
    query: patientNotificationsLiveQuery(patientId),
  });
}
