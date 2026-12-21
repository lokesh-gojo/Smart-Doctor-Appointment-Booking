import { Hono } from "hono";
import { cors } from "hono/cors";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});
attachDatabasePool(pool);

const app = new Hono();

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

function maskName(rawName = "Guest") {
  const parts = String(rawName).trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || "Guest";
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

app.get("/", async (c) => {
  const { rows } = await pool.query("SELECT NOW() AS db_time, current_database() AS db");
  return c.json({
    success: true,
    service: "mediqueue-queue-function",
    branch: process.env.NEON_BRANCH || "unknown",
    branchId: process.env.NEON_BRANCH_ID || null,
    dbTime: rows[0]?.db_time,
    database: rows[0]?.db,
  });
});

app.get("/health", async (c) => {
  const { rows } = await pool.query("SELECT NOW() AS db_time");
  return c.json({
    success: true,
    status: "ok",
    service: "mediqueue-queue-function",
    branch: process.env.NEON_BRANCH || "unknown",
    dbTime: rows[0]?.db_time,
  });
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

app.get("/display/:doctorId/:date", async (c) => {
  const { doctorId, date } = c.req.param();
  if (!UUID_RE.test(doctorId) || !DATE_RE.test(date)) {
    return c.json({ success: false, message: "Invalid doctorId or date format" }, 400);
  }

  const docRes = await pool.query(
    `SELECT id AS "_id", name, speciality, degree, avg_consult_mins AS "avgConsultMins", available, image
     FROM doctors WHERE id = $1`,
    [doctorId]
  );

  if (docRes.rowCount === 0) {
    return c.json({ success: false, message: "Doctor not found" }, 404);
  }

  const queueRes = await pool.query(
    `SELECT doctor_id AS "doctorId", slot_date AS "slotDate", current_token AS "currentToken",
            last_token_issued AS "lastTokenIssued", delay_minutes AS "delayMinutes"
     FROM queue_states WHERE doctor_id = $1 AND slot_date = $2`,
    [doctorId, date]
  );

  const queueState = queueRes.rows[0] || {
    doctorId,
    slotDate: date,
    currentToken: 0,
    lastTokenIssued: 0,
    delayMinutes: 0,
  };

  const tokensRes = await pool.query(
    `SELECT a.token_number AS "tokenNumber", a.queue_status AS "queueStatus",
            a.slot_time AS "slotTime", a.visit_type AS "visitType",
            a.priority_level AS "priorityLevel", a.checked_in AS "checkedIn",
            COALESCE(u.name, NULLIF(a.walk_in_name, ''), 'Guest') AS "rawName"
     FROM appointments a
     LEFT JOIN users u ON u.id = a.patient_id
     WHERE a.doctor_id = $1 AND a.slot_date = $2
       AND a.queue_status IN ('WAITING', 'IN_PROGRESS')
     ORDER BY
       CASE WHEN a.queue_status = 'IN_PROGRESS' THEN 0 ELSE 1 END,
       (a.priority_level = 'URGENT') DESC,
       a.token_number ASC`,
    [doctorId, date]
  );

  const summaryRes = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE queue_status = 'WAITING')::int AS "waitingCount",
       COUNT(*) FILTER (WHERE queue_status = 'WAITING' AND checked_in = TRUE)::int AS "checkedInCount",
       COUNT(*) FILTER (WHERE queue_status = 'COMPLETED')::int AS "servedCount"
     FROM appointments
     WHERE doctor_id = $1 AND slot_date = $2`,
    [doctorId, date]
  );

  const tokens = tokensRes.rows.map((row) => ({
    tokenNumber: row.tokenNumber,
    queueStatus: row.queueStatus,
    priorityLevel: row.priorityLevel || "NORMAL",
    checkedIn: Boolean(row.checkedIn),
    slotTime: row.slotTime,
    visitType: row.visitType,
    maskedName: maskName(row.rawName),
  }));

  return c.json({
    success: true,
    message: "Lobby display data fetched via Neon Function",
    data: {
      doctor: docRes.rows[0],
      queueState,
      tokens,
      summary: summaryRes.rows[0] || {
        waitingCount: 0,
        checkedInCount: 0,
        servedCount: 0,
      },
    },
  });
});

function base64UrlToUint8Array(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(str.length / 4) * 4, "=");
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function verifyHs256Jwt(
  token: string,
  secret: string
): Promise<{ sub: string; role: string; purpose?: string } | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const sig = base64UrlToUint8Array(parts[2]);
    const valid = await crypto.subtle.verify("HMAC", key, sig, data);
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[1])));
    if (payload.exp && Date.now() >= payload.exp * 1000) return null;
    if (payload.purpose === "staff_handoff") return null;
    return payload;
  } catch {
    return null;
  }
}

app.get("/stream/:appointmentId", async (c) => {
  const { appointmentId } = c.req.param();
  if (!UUID_RE.test(appointmentId)) {
    return c.json({ success: false, message: "Invalid appointmentId format" }, 400);
  }
  const authHeader = c.req.header("Authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : (c.req.query("token") || "").trim();
  if (!token) {
    return c.json({ success: false, message: "Authentication required" }, 401);
  }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return c.json(
      { success: false, message: "Stream auth secret not configured on edge function; use /api/queue/stream/:appointmentId" },
      503
    );
  }
  const claims = await verifyHs256Jwt(token, secret);
  if (!claims?.sub || !claims?.role) {
    return c.json({ success: false, message: "Invalid or expired token" }, 401);
  }
  const ownerCheck = await pool.query(
    "SELECT patient_id, doctor_id FROM appointments WHERE id = $1",
    [appointmentId]
  );
  if (ownerCheck.rowCount === 0) {
    return c.json({ success: false, message: "Appointment not found" }, 404);
  }
  const owner = ownerCheck.rows[0];
  const allowed =
    claims.role === "admin" ||
    (claims.role === "patient" && owner.patient_id === claims.sub) ||
    (claims.role === "doctor" && owner.doctor_id === claims.sub);
  if (!allowed) {
    return c.json({ success: false, message: "Forbidden" }, 403);
  }
  const encoder = new TextEncoder();

  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let pingTimer: ReturnType<typeof setInterval> | undefined;

  const fetchSnapshot = async () => {
    const apptRes = await pool.query(
      `SELECT a.id AS "appointmentId", a.token_number AS "tokenNumber",
              a.queue_status AS "queueStatus", a.slot_date AS "slotDate",
              a.slot_time AS "slotTime", a.doctor_id AS "doctorId",
              a.priority_level AS "priorityLevel", a.checked_in AS "checkedIn",
              a.checked_in_at AS "checkedInAt", a.called_at AS "calledAt",
              d.name AS "doctorName", d.speciality, d.avg_consult_mins AS "avgConsultMins", d.image
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.id = $1`,
      [appointmentId]
    );
    if (apptRes.rowCount === 0) return null;
    const appt = apptRes.rows[0];

    const qRes = await pool.query(
      `SELECT current_token, delay_minutes, last_token_issued
       FROM queue_states WHERE doctor_id = $1 AND slot_date = $2`,
      [appt.doctorId, appt.slotDate]
    );
    const currentToken = qRes.rows[0]?.current_token ?? 0;
    const delayMinutes = qRes.rows[0]?.delay_minutes ?? 0;
    const lastTokenIssued = qRes.rows[0]?.last_token_issued ?? appt.tokenNumber;

    const summaryRes = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE queue_status = 'WAITING')::int AS "waitingCount",
         COUNT(*) FILTER (WHERE queue_status = 'WAITING' AND checked_in = TRUE)::int AS "checkedInCount",
         COUNT(*) FILTER (WHERE queue_status = 'COMPLETED')::int AS "servedCount"
       FROM appointments
       WHERE doctor_id = $1 AND slot_date = $2`,
      [appt.doctorId, appt.slotDate]
    );
    const summaryRow = summaryRes.rows[0] || {};

    let patientsAhead = 0;
    let estimatedWaitMins = 0;
    if (appt.queueStatus === "WAITING") {
      const aheadRes = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM appointments
         WHERE doctor_id = $1 AND slot_date = $2 AND queue_status = 'WAITING' AND id <> $3
           AND (
             CASE
               WHEN $4 = 'URGENT' THEN (priority_level = 'URGENT' AND token_number < $5)
               ELSE (priority_level = 'URGENT' OR token_number < $5)
             END
           )`,
        [
          appt.doctorId,
          appt.slotDate,
          appt.appointmentId,
          appt.priorityLevel || "NORMAL",
          appt.tokenNumber,
        ]
      );
      patientsAhead = aheadRes.rows[0]?.cnt ?? 0;
      estimatedWaitMins = patientsAhead * appt.avgConsultMins + delayMinutes;
    }

    return {
      appointmentId: appt.appointmentId,
      tokenNumber: appt.tokenNumber,
      queueStatus: appt.queueStatus,
      priorityLevel: appt.priorityLevel || "NORMAL",
      checkedIn: Boolean(appt.checkedIn),
      checkedInAt: appt.checkedInAt || null,
      calledAt: appt.calledAt || null,
      currentToken,
      lastTokenIssued,
      patientsAhead,
      delayMinutes,
      estimatedWaitMins,
      avgConsultMins: appt.avgConsultMins,
      waitingCount: summaryRow.waitingCount ?? 0,
      checkedInCount: summaryRow.checkedInCount ?? 0,
      servedCount: summaryRow.servedCount ?? 0,
      slotDate: appt.slotDate,
      slotTime: appt.slotTime,
      doctor: {
        _id: appt.doctorId,
        name: appt.doctorName,
        speciality: appt.speciality,
        image: appt.image,
      },
    };
  };

  let lastPayload = "";
  return new Response(
    new ReadableStream<Uint8Array>({
      async start(controller) {
        const push = async () => {
          try {
            const snap = await fetchSnapshot();
            if (!snap) return;
            const serialized = JSON.stringify(snap);
            if (serialized !== lastPayload) {
              lastPayload = serialized;
              controller.enqueue(encoder.encode(`event: status\ndata: ${serialized}\n\n`));
            }
          } catch {
            // Keep stream open on transient error
          }
        };

        await push();
        pollTimer = setInterval(push, 3000);
        pingTimer = setInterval(() => {
          controller.enqueue(encoder.encode(": ping\n\n"));
        }, 25000);
      },
      cancel() {
        if (pollTimer) clearInterval(pollTimer);
        if (pingTimer) clearInterval(pingTimer);
      },
    }),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
      },
    }
  );
});

export default app;
