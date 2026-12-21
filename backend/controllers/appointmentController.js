import { randomUUID } from "crypto";
import { query, withTransaction } from "../db/postgres.js";
import {
  APPOINTMENT_WITH_RELATIONS_SELECT,
  mapAppointmentRow,
} from "../db/mappers.js";
import { AppError } from "../middleware/errorHandler.js";
import { emitQueueUpdate } from "../utils/queueEvents.js";
import {
  createTokenNotification,
  getDoctorDisplayName,
} from "../services/notificationService.js";
import {
  uploadObject,
  getPresignedReadUrl,
  deleteObject,
  isObjectStorageConfigured,
} from "../services/storageService.js";

function getLocalTodayYMD(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function fetchAppointmentWithRelations(id, executor = { query }) {
  const res = await executor.query(
    `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
    [id]
  );
  return res.rows[0] ? mapAppointmentRow(res.rows[0]) : null;
}

export async function bookAppointment(req, res, next) {
  const {
    doctorId,
    slotDate,
    slotTime,
    reason = "",
    consultationType = "IN_PERSON",
    patientUhid = "",
    contactPhone = "",
    patientAge = null,
    patientGender = "",
    patientAddress = "",
  } = req.body;
  const patientId = req.auth.sub;

  try {
    const todayStr = getLocalTodayYMD();
    if (slotDate < todayStr) {
      throw new AppError("Cannot book an appointment in the past", 400);
    }

    const result = await withTransaction(async (client) => {
      const docRes = await client.query(
        "SELECT id, available, fees, slots_booked FROM doctors WHERE id = $1 FOR UPDATE",
        [doctorId]
      );
      if (docRes.rowCount === 0) {
        throw new AppError("Doctor not found", 404);
      }
      const doctor = docRes.rows[0];
      if (!doctor.available) {
        throw new AppError("Doctor is currently unavailable for appointments", 400);
      }

      const slotsBooked = { ...(doctor.slots_booked || {}) };
      const daySlots = Array.isArray(slotsBooked[slotDate])
        ? [...slotsBooked[slotDate]]
        : [];
      if (daySlots.includes(slotTime)) {
        throw new AppError("Selected slot is already booked", 409);
      }

      const existingActive = await client.query(
        `SELECT id FROM appointments
         WHERE doctor_id = $1 AND slot_date = $2 AND slot_time = $3
           AND queue_status IN ('WAITING', 'IN_PROGRESS', 'COMPLETED')`,
        [doctorId, slotDate, slotTime]
      );
      if (existingActive.rowCount > 0) {
        throw new AppError("Selected slot is already booked", 409);
      }

      daySlots.push(slotTime);
      slotsBooked[slotDate] = daySlots;
      await client.query(
        "UPDATE doctors SET slots_booked = $1::jsonb, updated_at = NOW() WHERE id = $2",
        [JSON.stringify(slotsBooked), doctorId]
      );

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
           patient_id, visit_type, reason, doctor_id, slot_date, slot_time,
           amount, token_number, payment_status, queue_status,
           consultation_type, patient_uhid, contact_phone, patient_age, patient_gender, patient_address
         )
         VALUES (
           $1, 'ONLINE', $2, $3, $4, $5,
           $6, $7, 'PENDING', 'WAITING',
           $8, $9, $10, $11, $12, $13
         )
         RETURNING id`,
        [
          patientId,
          reason,
          doctorId,
          slotDate,
          slotTime,
          doctor.fees,
          tokenNumber,
          consultationType,
          patientUhid,
          contactPhone,
          patientAge ?? null,
          patientGender,
          patientAddress,
        ]
      );

      const doctorName = await getDoctorDisplayName(client, doctorId);
      await createTokenNotification(client, {
        patientId,
        appointmentId: createdRes.rows[0].id,
        doctorId,
        slotDate,
        tokenNumber,
        eventType: "TOKEN_BOOKED",
        title: `Token #${tokenNumber} Confirmed`,
        message: `Appointment booked with ${doctorName} on ${slotDate} at ${slotTime}. We'll notify you live as your turn approaches.`,
      });

      return {
        appointmentId: createdRes.rows[0].id,
        tokenNumber,
      };
    });

    const appointment = await fetchAppointmentWithRelations(result.appointmentId);
    emitQueueUpdate(doctorId, slotDate);

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      data: {
        appointment,
        tokenNumber: result.tokenNumber,
      },
    });
  } catch (err) {
    if (err?.code === "23505") {
      return next(new AppError("Selected slot is already booked", 409));
    }
    return next(err);
  }
}

export async function getMyAppointments(req, res, next) {
  try {
    const result = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT}
       WHERE a.patient_id = $1
       ORDER BY a.created_at DESC`,
      [req.auth.sub]
    );
    const appointments = result.rows.map(mapAppointmentRow);

    return res.status(200).json({
      success: true,
      message: "Appointments fetched",
      data: { appointments },
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelAppointment(req, res, next) {
  try {
    const result = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.id]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const appt = apptRes.rows[0];

      if (req.auth.role === "patient" && appt.patient_id !== req.auth.sub) {
        throw new AppError("Forbidden: you can only cancel your own appointments", 403);
      }
      if (req.auth.role === "doctor" && appt.doctor_id !== req.auth.sub) {
        throw new AppError("Forbidden: you can only cancel your own appointments", 403);
      }
      if (appt.queue_status === "CANCELLED") {
        throw new AppError("Appointment is already cancelled", 400);
      }
      if (["COMPLETED", "NO_SHOW"].includes(appt.queue_status)) {
        throw new AppError(
          `Cannot cancel an appointment with status ${appt.queue_status}`,
          400
        );
      }

      const nextPaymentStatus =
        appt.payment_status === "PAID" ? "REFUNDED" : appt.payment_status;

      await client.query(
        `UPDATE appointments
         SET queue_status = 'CANCELLED', payment_status = $1, updated_at = NOW()
         WHERE id = $2`,
        [nextPaymentStatus, appt.id]
      );

      if (appt.visit_type !== "WALK_IN") {
        const docRes = await client.query(
          "SELECT slots_booked FROM doctors WHERE id = $1 FOR UPDATE",
          [appt.doctor_id]
        );
        if (docRes.rowCount > 0) {
          const slotsBooked = { ...(docRes.rows[0].slots_booked || {}) };
          const daySlots = Array.isArray(slotsBooked[appt.slot_date])
            ? slotsBooked[appt.slot_date].filter((s) => s !== appt.slot_time)
            : [];
          slotsBooked[appt.slot_date] = daySlots;
          await client.query(
            "UPDATE doctors SET slots_booked = $1::jsonb, updated_at = NOW() WHERE id = $2",
            [JSON.stringify(slotsBooked), appt.doctor_id]
          );
        }
      }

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
        eventType: "TOKEN_CANCELLED",
        title: `Token #${appt.token_number} Cancelled`,
        message: `Your appointment with ${doctorName} on ${appt.slot_date} (${appt.slot_time}) has been cancelled and the slot was released.`,
      });

      return { id: appt.id, doctorId: appt.doctor_id, slotDate: appt.slot_date };
    });

    emitQueueUpdate(result.doctorId, result.slotDate);
    const updated = await fetchAppointmentWithRelations(result.id);

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled and slot released",
      data: { appointment: updated },
    });
  } catch (err) {
    return next(err);
  }
}

export async function rescheduleAppointment(req, res, next) {
  const { slotDate: newDate, slotTime: newTime } = req.body;

  try {
    if (newDate < getLocalTodayYMD()) {
      throw new AppError("Cannot reschedule an appointment to a past date", 400);
    }
    const result = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.id]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const appt = apptRes.rows[0];

      if (req.auth.role === "patient" && appt.patient_id !== req.auth.sub) {
        throw new AppError(
          "Forbidden: you can only reschedule your own appointments",
          403
        );
      }
      if (req.auth.role === "doctor" && appt.doctor_id !== req.auth.sub) {
        throw new AppError(
          "Forbidden: you can only reschedule your own appointments",
          403
        );
      }
      if (appt.visit_type === "WALK_IN") {
        throw new AppError("Walk-in tokens cannot be rescheduled to future slots", 400);
      }
      if (appt.queue_status !== "WAITING") {
        throw new AppError("Only waiting appointments can be rescheduled", 400);
      }
      if (appt.slot_date === newDate && appt.slot_time === newTime) {
        throw new AppError("Please pick a different date or time slot", 400);
      }

      const docRes = await client.query(
        "SELECT id, available, slots_booked FROM doctors WHERE id = $1 FOR UPDATE",
        [appt.doctor_id]
      );
      if (docRes.rowCount === 0 || !docRes.rows[0].available) {
        throw new AppError(
          "Doctor is currently unavailable for rescheduling",
          400
        );
      }

      const slotsBooked = { ...(docRes.rows[0].slots_booked || {}) };
      const targetSlots = Array.isArray(slotsBooked[newDate])
        ? [...slotsBooked[newDate]]
        : [];
      if (targetSlots.includes(newTime)) {
        throw new AppError("Target slot is already booked", 409);
      }

      const oldDate = appt.slot_date;
      const oldTime = appt.slot_time;

      if (Array.isArray(slotsBooked[oldDate])) {
        slotsBooked[oldDate] = slotsBooked[oldDate].filter((s) => s !== oldTime);
      }
      // Note: if oldDate === newDate, filter ran on slotsBooked[newDate] before pushing
      const finalTargetSlots = Array.isArray(slotsBooked[newDate])
        ? [...slotsBooked[newDate]]
        : [];
      finalTargetSlots.push(newTime);
      slotsBooked[newDate] = finalTargetSlots;

      let nextToken = Number(appt.token_number);
      if (newDate !== oldDate) {
        const qRes = await client.query(
          `INSERT INTO queue_states (doctor_id, slot_date, last_token_issued)
           VALUES ($1, $2, 1)
           ON CONFLICT (doctor_id, slot_date)
           DO UPDATE SET last_token_issued = queue_states.last_token_issued + 1, updated_at = NOW()
           RETURNING last_token_issued`,
          [appt.doctor_id, newDate]
        );
        nextToken = Number(qRes.rows[0].last_token_issued);
      }

      await client.query(
        `UPDATE appointments
         SET slot_date = $1, slot_time = $2, token_number = $3, updated_at = NOW()
         WHERE id = $4`,
        [newDate, newTime, nextToken, appt.id]
      );

      await client.query(
        "UPDATE doctors SET slots_booked = $1::jsonb, updated_at = NOW() WHERE id = $2",
        [JSON.stringify(slotsBooked), appt.doctor_id]
      );

      const doctorName = await getDoctorDisplayName(client, appt.doctor_id);
      await createTokenNotification(client, {
        patientId: appt.patient_id,
        appointmentId: appt.id,
        doctorId: appt.doctor_id,
        slotDate: newDate,
        tokenNumber: nextToken,
        eventType: "TOKEN_BOOKED",
        title: `Token #${nextToken} Rescheduled`,
        message: `Your appointment with ${doctorName} moved to ${newDate} at ${newTime}.`,
      });

      return {
        id: appt.id,
        doctorId: appt.doctor_id,
        oldDate,
        newDate,
        newTime,
        tokenNumber: nextToken,
      };
    });

    emitQueueUpdate(result.doctorId, result.oldDate);
    if (result.newDate !== result.oldDate) {
      emitQueueUpdate(result.doctorId, result.newDate);
    }

    const updated = await fetchAppointmentWithRelations(result.id);

    return res.status(200).json({
      success: true,
      message: `Rescheduled to ${result.newDate} at ${result.newTime} (Token #${result.tokenNumber})`,
      data: { appointment: updated },
    });
  } catch (err) {
    if (err?.code === "23505") {
      return next(new AppError("Target slot is already booked", 409));
    }
    return next(err);
  }
}

export async function reviewAppointment(req, res, next) {
  try {
    const { rating, reviewText = "" } = req.body;

    const { doctorId, ratingAvg, ratingCount } = await withTransaction(
      async (client) => {
        const apptRes = await client.query(
          "SELECT id, patient_id, doctor_id, queue_status, rating FROM appointments WHERE id = $1 FOR UPDATE",
          [req.params.id]
        );
        if (apptRes.rowCount === 0) {
          throw new AppError("Appointment not found", 404);
        }
        const appt = apptRes.rows[0];
        if (appt.patient_id !== req.auth.sub) {
          throw new AppError(
            "Forbidden: you can only review your own appointments",
            403
          );
        }
        if (appt.queue_status !== "COMPLETED") {
          throw new AppError(
            "You can rate a doctor only after consultation is completed",
            400
          );
        }
        if (appt.rating !== null) {
          throw new AppError(
            "You have already submitted a rating for this appointment",
            409
          );
        }

        await client.query(
          "UPDATE appointments SET rating = $1, review_text = $2, updated_at = NOW() WHERE id = $3",
          [rating, reviewText, appt.id]
        );

        const aggRes = await client.query(
          `SELECT ROUND(AVG(rating)::numeric, 1) AS avg, COUNT(*)::int AS cnt
           FROM appointments WHERE doctor_id = $1 AND rating IS NOT NULL`,
          [appt.doctor_id]
        );
        const avg = Number(aggRes.rows[0]?.avg || rating);
        const cnt = Number(aggRes.rows[0]?.cnt || 1);

        await client.query(
          "UPDATE doctors SET rating_avg = $1, rating_count = $2, updated_at = NOW() WHERE id = $3",
          [avg, cnt, appt.doctor_id]
        );

        return { doctorId: appt.doctor_id, ratingAvg: avg, ratingCount: cnt };
      }
    );

    const updated = await fetchAppointmentWithRelations(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Thank you for rating your consultation",
      data: { appointment: updated, ratingAvg, ratingCount, doctorId },
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadAppointmentAttachment(req, res, next) {
  try {
    if (!isObjectStorageConfigured()) {
      throw new AppError("Neon Object Storage is not configured on the server", 503);
    }

    const appt = await fetchAppointmentWithRelations(req.params.id);
    if (!appt) {
      throw new AppError("Appointment not found", 404);
    }

    const patientIdStr = appt.patientId?._id || appt.patientId;
    const doctorIdStr = appt.doctorId?._id || appt.doctorId;

    if (req.auth.role === "patient" && patientIdStr !== req.auth.sub) {
      throw new AppError("Forbidden: cannot attach files to another patient's booking", 403);
    }
    if (req.auth.role === "doctor" && doctorIdStr !== req.auth.sub) {
      throw new AppError("Forbidden: appointment belongs to another doctor", 403);
    }

    const { fileName, contentType, contentBase64 } = req.body;
    const cleanBase64 = contentBase64.replace(/^data:[^;]+;base64,/, "");
    const buffer = Buffer.from(cleanBase64, "base64");
    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      throw new AppError("Attachment must be between 1 byte and 3 MB", 400);
    }

    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
    const key = `appointments/${appt._id}/${randomUUID()}-${safeFileName}`;

    const oldKey = appt.attachmentKey;
    await uploadObject(key, buffer, contentType);

    await query(
      `UPDATE appointments
       SET attachment_key = $1, attachment_name = $2, updated_at = NOW()
       WHERE id = $3`,
      [key, safeFileName, appt._id]
    );

    if (oldKey && oldKey !== key) {
      deleteObject(oldKey).catch(() => {});
    }

    const downloadUrl = await getPresignedReadUrl(key, 3600);
    const updated = await fetchAppointmentWithRelations(appt._id);

    return res.status(200).json({
      success: true,
      message: "Medical report uploaded to Neon Object Storage",
      data: {
        attachmentKey: key,
        attachmentName: safeFileName,
        downloadUrl,
        appointment: updated,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAppointmentAttachmentUrl(req, res, next) {
  try {
    if (!isObjectStorageConfigured()) {
      throw new AppError("Neon Object Storage is not configured on the server", 503);
    }

    const appt = await fetchAppointmentWithRelations(req.params.id);
    if (!appt) {
      throw new AppError("Appointment not found", 404);
    }

    const patientIdStr = appt.patientId?._id || appt.patientId;
    const doctorIdStr = appt.doctorId?._id || appt.doctorId;

    if (req.auth.role === "patient" && patientIdStr !== req.auth.sub) {
      throw new AppError("Forbidden", 403);
    }
    if (req.auth.role === "doctor" && doctorIdStr !== req.auth.sub) {
      throw new AppError("Forbidden", 403);
    }

    if (!appt.attachmentKey) {
      throw new AppError("No attachment found for this appointment", 404);
    }

    const url = await getPresignedReadUrl(appt.attachmentKey, 3600);
    return res.status(200).json({
      success: true,
      message: "Presigned URL generated",
      data: {
        attachmentName: appt.attachmentName,
        attachmentKey: appt.attachmentKey,
        url,
      },
    });
  } catch (err) {
    return next(err);
  }
}
