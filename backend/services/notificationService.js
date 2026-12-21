import { query as defaultQuery } from "../db/postgres.js";

function exec(executor) {
  return executor?.query ? executor.query.bind(executor) : defaultQuery;
}

export async function getDoctorDisplayName(executor, doctorId) {
  const run = exec(executor);
  const res = await run("SELECT name FROM doctors WHERE id = $1", [doctorId]);
  return res.rows[0]?.name || "your doctor";
}

export async function createTokenNotification(
  executor,
  {
    patientId,
    appointmentId = null,
    doctorId,
    slotDate,
    tokenNumber,
    eventType,
    title,
    message,
  }
) {
  if (!patientId || !doctorId) return null;
  const run = exec(executor);
  const res = await run(
    `INSERT INTO token_notifications (
       patient_id, appointment_id, doctor_id, slot_date, token_number,
       event_type, title, message
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, patient_id, appointment_id, doctor_id, slot_date, token_number,
               event_type, title, message, is_read, created_at`,
    [
      patientId,
      appointmentId,
      doctorId,
      slotDate,
      Number(tokenNumber),
      eventType,
      title,
      message,
    ]
  );
  return res.rows[0] || null;
}

export async function notifyUpNextPatient(
  executor,
  doctorId,
  slotDate,
  doctorName
) {
  const run = exec(executor);
  const res = await run(
    `SELECT id, patient_id, token_number, priority_level
     FROM appointments
     WHERE doctor_id = $1 AND slot_date = $2 AND queue_status = 'WAITING'
     ORDER BY (priority_level = 'URGENT') DESC, token_number ASC
     LIMIT 1`,
    [doctorId, slotDate]
  );
  const next = res.rows[0];
  if (!next || !next.patient_id) return null;

  return createTokenNotification(executor, {
    patientId: next.patient_id,
    appointmentId: next.id,
    doctorId,
    slotDate,
    tokenNumber: next.token_number,
    eventType: "TOKEN_UP_NEXT",
    title: `Token #${next.token_number} — You're Up Next!`,
    message: `No patients ahead of you for ${doctorName}. Please stay near the consultation room.`,
  });
}

export async function notifyWaitingDelay(
  executor,
  doctorId,
  slotDate,
  doctorName,
  delayMinutes
) {
  const run = exec(executor);
  const title =
    delayMinutes > 0
      ? `Schedule Delay: +${delayMinutes} mins`
      : "Queue Back on Schedule";
  const message =
    delayMinutes > 0
      ? `${doctorName} is running ${delayMinutes} mins behind schedule. Your wait time has been updated.`
      : `${doctorName}'s delay has been cleared. Consultations are back on schedule.`;

  const res = await run(
    `INSERT INTO token_notifications (
       patient_id, appointment_id, doctor_id, slot_date, token_number,
       event_type, title, message
     )
     SELECT a.patient_id, a.id, a.doctor_id, a.slot_date, a.token_number,
            'TOKEN_DELAY', $3, $4
     FROM appointments a
     WHERE a.doctor_id = $1
       AND a.slot_date = $2
       AND a.queue_status = 'WAITING'
       AND a.patient_id IS NOT NULL`,
    [doctorId, slotDate, title, message]
  );
  return res.rowCount || 0;
}
