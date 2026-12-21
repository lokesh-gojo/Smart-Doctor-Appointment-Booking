import { query, withTransaction } from "../db/postgres.js";
import {
  APPOINTMENT_WITH_RELATIONS_SELECT,
  mapAppointmentRow,
  mapQueueStateRow,
} from "../db/mappers.js";
import { AppError } from "../middleware/errorHandler.js";
import { emitQueueUpdate, subscribeQueueUpdate } from "../utils/queueEvents.js";
import {
  createTokenNotification,
  getDoctorDisplayName,
  notifyUpNextPatient,
  notifyWaitingDelay,
} from "../services/notificationService.js";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function resolveDoctorId(req) {
  if (req.auth.role === "doctor") {
    return req.auth.sub;
  }
  if (req.body.doctorId) {
    return req.body.doctorId;
  }
  throw new AppError("doctorId is required for admin queue operations", 400);
}

function maskPatientName(appt) {
  const raw = appt.p_name || appt.walk_in_name || "Guest";
  const parts = raw.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || "Guest";
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

async function buildQueueStatusPayload(appointmentId) {
  const apptRes = await query(
    `SELECT a.id, a.patient_id, a.doctor_id, a.slot_date, a.slot_time, a.token_number, a.queue_status,
            a.priority_level, a.checked_in, a.checked_in_at, a.called_at,
            d.name AS d_name, d.speciality AS d_speciality, d.avg_consult_mins AS d_avg_consult_mins, d.image AS d_image
     FROM appointments a
     JOIN doctors d ON d.id = a.doctor_id
     WHERE a.id = $1`,
    [appointmentId]
  );

  if (apptRes.rowCount === 0) {
    throw new AppError("Appointment not found", 404);
  }
  const appt = apptRes.rows[0];

  const qRes = await query(
    "SELECT current_token, delay_minutes, last_token_issued FROM queue_states WHERE doctor_id = $1 AND slot_date = $2",
    [appt.doctor_id, appt.slot_date]
  );
  const currentToken = Number(qRes.rows[0]?.current_token ?? 0);
  const delayMinutes = Number(qRes.rows[0]?.delay_minutes ?? 0);
  const lastTokenIssued = Number(
    qRes.rows[0]?.last_token_issued ?? appt.token_number
  );

  const summaryRes = await query(
    `SELECT
       COUNT(*) FILTER (WHERE queue_status = 'WAITING')::int AS waiting_count,
       COUNT(*) FILTER (WHERE queue_status = 'WAITING' AND checked_in = TRUE)::int AS checked_in_count,
       COUNT(*) FILTER (WHERE queue_status = 'COMPLETED')::int AS served_count
     FROM appointments
     WHERE doctor_id = $1 AND slot_date = $2`,
    [appt.doctor_id, appt.slot_date]
  );
  const summaryRow = summaryRes.rows[0] || {};

  let patientsAhead = 0;
  let estimatedWaitMins = 0;

  if (appt.queue_status === "WAITING") {
    const aheadRes = await query(
      `SELECT COUNT(*)::int AS cnt
       FROM appointments
       WHERE doctor_id = $1
         AND slot_date = $2
         AND queue_status = 'WAITING'
         AND id <> $3
         AND (
           CASE
             WHEN $4 = 'URGENT' THEN (priority_level = 'URGENT' AND token_number < $5)
             ELSE (priority_level = 'URGENT' OR token_number < $5)
           END
         )`,
      [
        appt.doctor_id,
        appt.slot_date,
        appt.id,
        appt.priority_level || "NORMAL",
        appt.token_number,
      ]
    );
    patientsAhead = Number(aheadRes.rows[0]?.cnt ?? 0);
    estimatedWaitMins =
      patientsAhead * Number(appt.d_avg_consult_mins) + delayMinutes;
  }

  return {
    appointment: appt,
    payload: {
      appointmentId: appt.id,
      tokenNumber: Number(appt.token_number),
      queueStatus: appt.queue_status,
      priorityLevel: appt.priority_level || "NORMAL",
      checkedIn: Boolean(appt.checked_in),
      checkedInAt: appt.checked_in_at || null,
      calledAt: appt.called_at || null,
      currentToken,
      lastTokenIssued,
      patientsAhead,
      delayMinutes,
      estimatedWaitMins,
      avgConsultMins: Number(appt.d_avg_consult_mins),
      waitingCount: Number(summaryRow.waiting_count ?? 0),
      checkedInCount: Number(summaryRow.checked_in_count ?? 0),
      servedCount: Number(summaryRow.served_count ?? 0),
      slotDate: appt.slot_date,
      slotTime: appt.slot_time,
      doctor: {
        _id: appt.doctor_id,
        name: appt.d_name,
        speciality: appt.d_speciality,
        image: appt.d_image,
      },
    },
  };
}

export async function getQueueStatus(req, res, next) {
  try {
    const { appointment, payload } = await buildQueueStatusPayload(
      req.params.appointmentId
    );

    if (
      req.auth.role === "patient" &&
      appointment.patient_id !== req.auth.sub
    ) {
      throw new AppError(
        "Forbidden: cannot view queue status for another patient",
        403
      );
    }

    if (
      req.auth.role === "doctor" &&
      appointment.doctor_id !== req.auth.sub
    ) {
      throw new AppError("Forbidden: appointment belongs to another doctor", 403);
    }

    return res.status(200).json({
      success: true,
      message: "Live queue status fetched",
      data: payload,
    });
  } catch (err) {
    return next(err);
  }
}

export async function streamQueueStatus(req, res, next) {
  try {
    const { appointmentId } = req.params;
    const { appointment, payload } = await buildQueueStatusPayload(appointmentId);

    if (
      req.auth.role === "patient" &&
      appointment.patient_id !== req.auth.sub
    ) {
      throw new AppError(
        "Forbidden: cannot stream queue status for another patient",
        403
      );
    }

    if (
      req.auth.role === "doctor" &&
      appointment.doctor_id !== req.auth.sub
    ) {
      throw new AppError("Forbidden: appointment belongs to another doctor", 403);
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = (data) => {
      res.write(`event: status\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent(payload);

    const unsubscribe = subscribeQueueUpdate(
      appointment.doctor_id,
      appointment.slot_date,
      async () => {
        try {
          const latest = await buildQueueStatusPayload(appointmentId);
          sendEvent(latest.payload);
        } catch {
          // Ignore transient stream errors
        }
      }
    );

    const heartbeat = setInterval(() => {
      res.write(`: ping\n\n`);
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicLobbyDisplay(req, res, next) {
  try {
    const { doctorId, date } = req.params;
    if (!DATE_REGEX.test(date)) {
      throw new AppError("Date must be in YYYY-MM-DD format", 400);
    }
    const docRes = await query(
      `SELECT id AS "_id", name, speciality, degree, avg_consult_mins AS "avgConsultMins", available, image
       FROM doctors WHERE id = $1`,
      [doctorId]
    );
    if (docRes.rowCount === 0) {
      throw new AppError("Doctor not found", 404);
    }

    const qRes = await query(
      "SELECT * FROM queue_states WHERE doctor_id = $1 AND slot_date = $2",
      [doctorId, date]
    );
    const queueState = mapQueueStateRow(qRes.rows[0], doctorId, date);

    const apptRes = await query(
      `SELECT a.token_number, a.queue_status, a.slot_time, a.visit_type, a.walk_in_name,
              a.priority_level, a.checked_in,
              u.name AS p_name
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

    const summaryRes = await query(
      `SELECT
         COUNT(*) FILTER (WHERE queue_status = 'WAITING')::int AS waiting_count,
         COUNT(*) FILTER (WHERE queue_status = 'WAITING' AND checked_in = TRUE)::int AS checked_in_count,
         COUNT(*) FILTER (WHERE queue_status = 'COMPLETED')::int AS served_count
       FROM appointments
       WHERE doctor_id = $1 AND slot_date = $2`,
      [doctorId, date]
    );
    const summaryRow = summaryRes.rows[0] || {};

    const tokens = apptRes.rows.map((row) => ({
      tokenNumber: Number(row.token_number),
      queueStatus: row.queue_status,
      priorityLevel: row.priority_level || "NORMAL",
      checkedIn: Boolean(row.checked_in),
      slotTime: row.slot_time,
      visitType: row.visit_type || "ONLINE",
      maskedName: maskPatientName(row),
    }));

    return res.status(200).json({
      success: true,
      message: "Lobby display data fetched",
      data: {
        doctor: docRes.rows[0],
        queueState,
        tokens,
        summary: {
          waitingCount: Number(summaryRow.waiting_count ?? 0),
          checkedInCount: Number(summaryRow.checked_in_count ?? 0),
          servedCount: Number(summaryRow.served_count ?? 0),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDoctorQueue(req, res, next) {
  try {
    const { doctorId, date } = req.params;
    if (!DATE_REGEX.test(date)) {
      throw new AppError("Date must be in YYYY-MM-DD format", 400);
    }

    if (req.auth.role === "doctor" && doctorId !== req.auth.sub) {
      throw new AppError("Forbidden: cannot inspect another doctor's queue", 403);
    }

    const qRes = await query(
      "SELECT * FROM queue_states WHERE doctor_id = $1 AND slot_date = $2",
      [doctorId, date]
    );
    const queueState = mapQueueStateRow(qRes.rows[0], doctorId, date);

    const apptRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT}
       WHERE a.doctor_id = $1 AND a.slot_date = $2
       ORDER BY a.token_number ASC`,
      [doctorId, date]
    );
    const appointments = apptRes.rows.map(mapAppointmentRow);

    const waitingQueue = appointments
      .filter((a) => a.queueStatus === "WAITING")
      .sort((a, b) => {
        const prioDiff =
          (b.priorityLevel === "URGENT" ? 1 : 0) -
          (a.priorityLevel === "URGENT" ? 1 : 0);
        return prioDiff !== 0 ? prioDiff : a.tokenNumber - b.tokenNumber;
      });

    const summary = {
      totalCount: appointments.length,
      waitingCount: waitingQueue.length,
      inProgressCount: appointments.filter((a) => a.queueStatus === "IN_PROGRESS").length,
      checkedInCount: appointments.filter(
        (a) => a.queueStatus === "WAITING" && a.checkedIn
      ).length,
      servedCount: appointments.filter((a) => a.queueStatus === "COMPLETED").length,
      noShowCount: appointments.filter((a) => a.queueStatus === "NO_SHOW").length,
      urgentCount: waitingQueue.filter((a) => a.priorityLevel === "URGENT").length,
      nextTokenNumber: waitingQueue[0]?.tokenNumber || 0,
    };

    return res.status(200).json({
      success: true,
      message: "Doctor queue fetched",
      data: {
        queueState,
        appointments,
        summary,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function addWalkInPatient(req, res, next) {
  try {
    const doctorId = resolveDoctorId(req);
    const {
      slotDate,
      walkInName,
      walkInPhone = "",
      reason = "",
      priorityLevel = "NORMAL",
    } = req.body;

    const result = await withTransaction(async (client) => {
      const docRes = await client.query(
        "SELECT id, fees FROM doctors WHERE id = $1",
        [doctorId]
      );
      if (docRes.rowCount === 0) {
        throw new AppError("Doctor not found", 404);
      }
      const doctor = docRes.rows[0];

      const qRes = await client.query(
        `INSERT INTO queue_states (doctor_id, slot_date, last_token_issued)
         VALUES ($1, $2, 1)
         ON CONFLICT (doctor_id, slot_date)
         DO UPDATE SET last_token_issued = queue_states.last_token_issued + 1, updated_at = NOW()
         RETURNING last_token_issued`,
        [doctorId, slotDate]
      );
      const tokenNumber = Number(qRes.rows[0].last_token_issued);

      const createdRes = await client.query(
        `INSERT INTO appointments (
           patient_id, visit_type, walk_in_name, walk_in_phone, reason,
           doctor_id, slot_date, slot_time, amount, payment_status,
           token_number, queue_status, priority_level, checked_in, checked_in_at
         )
         VALUES (
           NULL, 'WALK_IN', $1, $2, $3,
           $4, $5, $6, $7, 'PENDING',
           $8, 'WAITING', $9, TRUE, NOW()
         )
         RETURNING id`,
        [
          walkInName,
          walkInPhone,
          reason,
          doctorId,
          slotDate,
          `Walk-In #${tokenNumber}`,
          doctor.fees,
          tokenNumber,
          priorityLevel,
        ]
      );

      return { id: createdRes.rows[0].id, tokenNumber };
    });

    emitQueueUpdate(doctorId, slotDate);

    const apptRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [result.id]
    );

    return res.status(201).json({
      success: true,
      message: `Walk-in patient ${walkInName} issued Token #${result.tokenNumber}`,
      data: {
        appointment: mapAppointmentRow(apptRes.rows[0]),
        tokenNumber: result.tokenNumber,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function advanceQueue(req, res, next) {
  try {
    const doctorId = resolveDoctorId(req);
    const { slotDate } = req.body;

    const result = await withTransaction(async (client) => {
      const doctorName = await getDoctorDisplayName(client, doctorId);

      const completedRes = await client.query(
        `UPDATE appointments
         SET queue_status = 'COMPLETED', updated_at = NOW()
         WHERE doctor_id = $1 AND slot_date = $2 AND queue_status = 'IN_PROGRESS'
         RETURNING id, patient_id, token_number`,
        [doctorId, slotDate]
      );

      for (const comp of completedRes.rows) {
        await createTokenNotification(client, {
          patientId: comp.patient_id,
          appointmentId: comp.id,
          doctorId,
          slotDate,
          tokenNumber: comp.token_number,
          eventType: "TOKEN_COMPLETED",
          title: `Token #${comp.token_number} Completed`,
          message: `Your consultation with ${doctorName} is complete. Thank you for visiting!`,
        });
      }

      const nextRes = await client.query(
        `UPDATE appointments
         SET queue_status = 'IN_PROGRESS', called_at = NOW(), updated_at = NOW()
         WHERE id = (
           SELECT id FROM appointments
           WHERE doctor_id = $1 AND slot_date = $2 AND queue_status = 'WAITING'
           ORDER BY (priority_level = 'URGENT') DESC, token_number ASC
           LIMIT 1
           FOR UPDATE
         )
         RETURNING id, patient_id, token_number`,
        [doctorId, slotDate]
      );

      const nextRow = nextRes.rows[0] || null;
      const currentToken = nextRow ? Number(nextRow.token_number) : 0;

      if (nextRow?.patient_id) {
        await createTokenNotification(client, {
          patientId: nextRow.patient_id,
          appointmentId: nextRow.id,
          doctorId,
          slotDate,
          tokenNumber: nextRow.token_number,
          eventType: "TOKEN_CALLED",
          title: `Token #${nextRow.token_number} — It's Your Turn!`,
          message: `${doctorName} is ready for you now. Please proceed to the consultation room.`,
        });
      }

      if (nextRow) {
        await notifyUpNextPatient(client, doctorId, slotDate, doctorName);
      }

      const qRes = await client.query(
        `INSERT INTO queue_states (doctor_id, slot_date, current_token)
         VALUES ($1, $2, $3)
         ON CONFLICT (doctor_id, slot_date)
         DO UPDATE SET current_token = $3, updated_at = NOW()
         RETURNING *`,
        [doctorId, slotDate, currentToken]
      );

      return {
        queueState: mapQueueStateRow(qRes.rows[0], doctorId, slotDate),
        nextId: nextRow?.id || null,
      };
    });

    emitQueueUpdate(doctorId, slotDate);

    let activeAppointment = null;
    if (result.nextId) {
      const fullRes = await query(
        `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
        [result.nextId]
      );
      activeAppointment = mapAppointmentRow(fullRes.rows[0]);
    }

    return res.status(200).json({
      success: true,
      message: activeAppointment
        ? `Now serving Token #${activeAppointment.tokenNumber}`
        : "Queue completed — no waiting patients remaining",
      data: {
        queueState: result.queueState,
        activeAppointment,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDelay(req, res, next) {
  try {
    const doctorId = resolveDoctorId(req);
    const { slotDate, delayMinutes } = req.body;

    const prevRes = await query(
      "SELECT delay_minutes FROM queue_states WHERE doctor_id = $1 AND slot_date = $2",
      [doctorId, slotDate]
    );
    const prevDelay = Number(prevRes.rows[0]?.delay_minutes ?? 0);

    const qRes = await query(
      `INSERT INTO queue_states (doctor_id, slot_date, delay_minutes)
       VALUES ($1, $2, $3)
       ON CONFLICT (doctor_id, slot_date)
       DO UPDATE SET delay_minutes = $3, updated_at = NOW()
       RETURNING *`,
      [doctorId, slotDate, delayMinutes]
    );

    if (prevDelay !== delayMinutes) {
      const doctorName = await getDoctorDisplayName(null, doctorId);
      await notifyWaitingDelay(null, doctorId, slotDate, doctorName, delayMinutes);
    }

    emitQueueUpdate(doctorId, slotDate);

    return res.status(200).json({
      success: true,
      message:
        delayMinutes > 0
          ? `Delay updated to ${delayMinutes} mins`
          : "Delay reset to 0 mins",
      data: {
        queueState: mapQueueStateRow(qRes.rows[0], doctorId, slotDate),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNoShow(req, res, next) {
  try {
    const result = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.appointmentId]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const appt = apptRes.rows[0];

      if (req.auth.role === "doctor" && appt.doctor_id !== req.auth.sub) {
        throw new AppError("Forbidden: appointment belongs to another doctor", 403);
      }
      if (["CANCELLED", "COMPLETED", "NO_SHOW"].includes(appt.queue_status)) {
        throw new AppError(
          `Cannot mark appointment as no-show from status ${appt.queue_status}`,
          400
        );
      }

      await client.query(
        "UPDATE appointments SET queue_status = 'NO_SHOW', updated_at = NOW() WHERE id = $1",
        [appt.id]
      );

      await client.query(
        `UPDATE queue_states
         SET current_token = 0, updated_at = NOW()
         WHERE doctor_id = $1 AND slot_date = $2 AND current_token = $3`,
        [appt.doctor_id, appt.slot_date, appt.token_number]
      );

      const doctorName = await getDoctorDisplayName(client, appt.doctor_id);
      await createTokenNotification(client, {
        patientId: appt.patient_id,
        appointmentId: appt.id,
        doctorId: appt.doctor_id,
        slotDate: appt.slot_date,
        tokenNumber: appt.token_number,
        eventType: "TOKEN_NO_SHOW",
        title: `Token #${appt.token_number} Marked No-Show`,
        message: `You were marked No-Show for ${doctorName}. Contact the reception desk if you arrived late to be re-queued.`,
      });

      return appt;
    });

    emitQueueUpdate(result.doctor_id, result.slot_date);

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [result.id]
    );

    return res.status(200).json({
      success: true,
      message: `Token #${result.token_number} marked as No-Show`,
      data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleCheckIn(req, res, next) {
  try {
    const requestedCheckedIn =
      typeof req.body?.checkedIn === "boolean" ? req.body.checkedIn : null;

    const result = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.appointmentId]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const appt = apptRes.rows[0];

      if (
        req.auth.role === "patient" &&
        appt.patient_id !== req.auth.sub
      ) {
        throw new AppError("Forbidden: cannot check in for another patient", 403);
      }
      if (req.auth.role === "doctor" && appt.doctor_id !== req.auth.sub) {
        throw new AppError("Forbidden: appointment belongs to another doctor", 403);
      }
      if (appt.queue_status !== "WAITING") {
        throw new AppError(
          `Only WAITING tokens can check in (current status: ${appt.queue_status})`,
          400
        );
      }

      const nextCheckedIn =
        requestedCheckedIn !== null ? requestedCheckedIn : !Boolean(appt.checked_in);

      await client.query(
        `UPDATE appointments
         SET checked_in = $1,
             checked_in_at = CASE WHEN $1 THEN NOW() ELSE NULL END,
             updated_at = NOW()
         WHERE id = $2`,
        [nextCheckedIn, appt.id]
      );

      if (nextCheckedIn && !appt.checked_in) {
        const doctorName = await getDoctorDisplayName(client, appt.doctor_id);
        await createTokenNotification(client, {
          patientId: appt.patient_id,
          appointmentId: appt.id,
          doctorId: appt.doctor_id,
          slotDate: appt.slot_date,
          tokenNumber: appt.token_number,
          eventType: "TOKEN_CHECKED_IN",
          title: `Token #${appt.token_number} Checked In`,
          message: `You're checked in at the clinic for ${doctorName}. We'll notify you as your turn approaches.`,
        });
      }

      return { ...appt, checked_in: nextCheckedIn };
    });

    emitQueueUpdate(result.doctor_id, result.slot_date);

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [result.id]
    );

    return res.status(200).json({
      success: true,
      message: result.checked_in
        ? `Token #${result.token_number} checked in at clinic`
        : `Check-in cleared for Token #${result.token_number}`,
      data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function callSpecificToken(req, res, next) {
  try {
    const result = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.appointmentId]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const appt = apptRes.rows[0];

      if (req.auth.role === "doctor" && appt.doctor_id !== req.auth.sub) {
        throw new AppError("Forbidden: appointment belongs to another doctor", 403);
      }
      if (appt.queue_status !== "WAITING") {
        throw new AppError(
          `Only WAITING tokens can be called (current status: ${appt.queue_status})`,
          400
        );
      }

      const doctorName = await getDoctorDisplayName(client, appt.doctor_id);

      const completedRes = await client.query(
        `UPDATE appointments
         SET queue_status = 'COMPLETED', updated_at = NOW()
         WHERE doctor_id = $1 AND slot_date = $2 AND queue_status = 'IN_PROGRESS' AND id <> $3
         RETURNING id, patient_id, token_number`,
        [appt.doctor_id, appt.slot_date, appt.id]
      );

      for (const comp of completedRes.rows) {
        await createTokenNotification(client, {
          patientId: comp.patient_id,
          appointmentId: comp.id,
          doctorId: appt.doctor_id,
          slotDate: appt.slot_date,
          tokenNumber: comp.token_number,
          eventType: "TOKEN_COMPLETED",
          title: `Token #${comp.token_number} Completed`,
          message: `Your consultation with ${doctorName} is complete. Thank you for visiting!`,
        });
      }

      await client.query(
        `UPDATE appointments
         SET queue_status = 'IN_PROGRESS', called_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [appt.id]
      );

      await createTokenNotification(client, {
        patientId: appt.patient_id,
        appointmentId: appt.id,
        doctorId: appt.doctor_id,
        slotDate: appt.slot_date,
        tokenNumber: appt.token_number,
        eventType: "TOKEN_CALLED",
        title: `Token #${appt.token_number} — It's Your Turn!`,
        message: `${doctorName} is calling your token now. Please proceed to the consultation room.`,
      });

      await notifyUpNextPatient(client, appt.doctor_id, appt.slot_date, doctorName);

      const qRes = await client.query(
        `INSERT INTO queue_states (doctor_id, slot_date, current_token)
         VALUES ($1, $2, $3)
         ON CONFLICT (doctor_id, slot_date)
         DO UPDATE SET current_token = $3, updated_at = NOW()
         RETURNING *`,
        [appt.doctor_id, appt.slot_date, appt.token_number]
      );

      return {
        appt,
        queueState: mapQueueStateRow(qRes.rows[0], appt.doctor_id, appt.slot_date),
      };
    });

    emitQueueUpdate(result.appt.doctor_id, result.appt.slot_date);

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [result.appt.id]
    );

    return res.status(200).json({
      success: true,
      message: `Now serving Token #${result.appt.token_number}`,
      data: {
        queueState: result.queueState,
        activeAppointment: mapAppointmentRow(fullRes.rows[0]),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function requeueAppointment(req, res, next) {
  try {
    const result = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.appointmentId]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const appt = apptRes.rows[0];

      if (req.auth.role === "doctor" && appt.doctor_id !== req.auth.sub) {
        throw new AppError("Forbidden: appointment belongs to another doctor", 403);
      }
      if (appt.queue_status !== "NO_SHOW") {
        throw new AppError(
          `Only NO_SHOW tokens can be re-queued (current status: ${appt.queue_status})`,
          400
        );
      }

      await client.query(
        `UPDATE appointments
         SET queue_status = 'WAITING', called_at = NULL, updated_at = NOW()
         WHERE id = $1`,
        [appt.id]
      );

      const doctorName = await getDoctorDisplayName(client, appt.doctor_id);
      await createTokenNotification(client, {
        patientId: appt.patient_id,
        appointmentId: appt.id,
        doctorId: appt.doctor_id,
        slotDate: appt.slot_date,
        tokenNumber: appt.token_number,
        eventType: "TOKEN_REQUEUED",
        title: `Token #${appt.token_number} Returned to Queue`,
        message: `You are back in ${doctorName}'s waiting queue. Watch live updates for your turn.`,
      });

      return appt;
    });

    emitQueueUpdate(result.doctor_id, result.slot_date);

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [result.id]
    );

    return res.status(200).json({
      success: true,
      message: `Token #${result.token_number} returned to Waiting Queue`,
      data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateTokenPriority(req, res, next) {
  try {
    const { priorityLevel } = req.body;
    const result = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.appointmentId]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const appt = apptRes.rows[0];

      if (req.auth.role === "doctor" && appt.doctor_id !== req.auth.sub) {
        throw new AppError("Forbidden: appointment belongs to another doctor", 403);
      }
      if (appt.queue_status !== "WAITING") {
        throw new AppError(
          `Only WAITING tokens can change priority (current status: ${appt.queue_status})`,
          400
        );
      }

      await client.query(
        "UPDATE appointments SET priority_level = $1, updated_at = NOW() WHERE id = $2",
        [priorityLevel, appt.id]
      );

      if (priorityLevel === "URGENT" && appt.priority_level !== "URGENT") {
        const doctorName = await getDoctorDisplayName(client, appt.doctor_id);
        await createTokenNotification(client, {
          patientId: appt.patient_id,
          appointmentId: appt.id,
          doctorId: appt.doctor_id,
          slotDate: appt.slot_date,
          tokenNumber: appt.token_number,
          eventType: "TOKEN_PRIORITY",
          title: `Token #${appt.token_number} — Urgent Priority`,
          message: `${doctorName}'s queue team marked your token as Urgent Priority. You will be called next.`,
        });
      }

      return appt;
    });

    emitQueueUpdate(result.doctor_id, result.slot_date);

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [result.id]
    );

    return res.status(200).json({
      success: true,
      message: `Token #${result.token_number} priority set to ${priorityLevel}`,
      data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}
