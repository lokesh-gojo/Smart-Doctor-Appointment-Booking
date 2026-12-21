import { query, withTransaction } from "../db/postgres.js";
import {
  APPOINTMENT_WITH_RELATIONS_SELECT,
  mapAppointmentRow,
  mapDoctorRow,
} from "../db/mappers.js";
import { AppError } from "../middleware/errorHandler.js";
import { emitQueueUpdate } from "../utils/queueEvents.js";
import {
  createTokenNotification,
  getDoctorDisplayName,
  notifyUpNextPatient,
} from "../services/notificationService.js";

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function getDoctorDashboard(req, res, next) {
  try {
    const doctorId = req.auth.sub;
    const today =
      typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : getLocalDateString();

    const docRes = await query(
      `SELECT id, name, email, image, speciality, degree, experience, about,
              available, fees, avg_consult_mins, rating_avg, rating_count,
              address, slots_booked, created_at, updated_at
       FROM doctors WHERE id = $1`,
      [doctorId]
    );
    if (docRes.rowCount === 0) {
      throw new AppError("Doctor profile not found", 404);
    }

    const apptsRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT}
       WHERE a.doctor_id = $1
       ORDER BY a.created_at DESC`,
      [doctorId]
    );
    const appointments = apptsRes.rows.map(mapAppointmentRow);

    let earnings = 0;
    let completedCount = 0;
    let noShowCount = 0;
    let cancelledCount = 0;
    const uniquePatientIds = new Set();

    for (const appt of appointments) {
      if (appt.patientId?._id) {
        uniquePatientIds.add(String(appt.patientId._id));
      } else if (appt.walkInName) {
        uniquePatientIds.add(`walkin:${appt.walkInName}:${appt.walkInPhone}`);
      }

      if (appt.queueStatus === "COMPLETED") completedCount += 1;
      if (appt.queueStatus === "NO_SHOW") noShowCount += 1;
      if (appt.queueStatus === "CANCELLED") cancelledCount += 1;

      const isBillable =
        appt.paymentStatus === "PAID" ||
        (appt.queueStatus === "COMPLETED" && appt.paymentStatus !== "REFUNDED");
      if (isBillable && appt.queueStatus !== "CANCELLED") {
        earnings += appt.amount;
      }
    }

    const finalized = completedCount + noShowCount + cancelledCount;
    const completionRate =
      finalized > 0 ? Math.round((completedCount / finalized) * 100) : 0;

    const todayAppts = appointments.filter((a) => a.slotDate === today);
    const todayWaitingCount = todayAppts.filter(
      (a) => a.queueStatus === "WAITING"
    ).length;
    const todayInProgressCount = todayAppts.filter(
      (a) => a.queueStatus === "IN_PROGRESS"
    ).length;
    const todayCompletedCount = todayAppts.filter(
      (a) => a.queueStatus === "COMPLETED"
    ).length;

    const qRes = await query(
      "SELECT current_token, delay_minutes FROM queue_states WHERE doctor_id = $1 AND slot_date = $2",
      [doctorId, today]
    );

    return res.status(200).json({
      success: true,
      message: "Doctor dashboard fetched",
      data: {
        doctor: mapDoctorRow(docRes.rows[0]),
        earnings,
        totalAppointments: appointments.length,
        completedCount,
        noShowCount,
        cancelledCount,
        completionRate,
        uniquePatients: uniquePatientIds.size,
        todaySummary: {
          slotDate: today,
          waitingCount: todayWaitingCount,
          inProgressCount: todayInProgressCount,
          completedCount: todayCompletedCount,
          currentToken: Number(qRes.rows[0]?.current_token || 0),
          delayMinutes: Number(qRes.rows[0]?.delay_minutes || 0),
        },
        latestAppointments: appointments.slice(0, 10),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDoctorAppointments(req, res, next) {
  try {
    const result = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT}
       WHERE a.doctor_id = $1
       ORDER BY a.slot_date DESC, a.token_number ASC, a.created_at DESC`,
      [req.auth.sub]
    );

    return res.status(200).json({
      success: true,
      message: "Doctor appointments fetched",
      data: { appointments: result.rows.map(mapAppointmentRow) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function completeAppointment(req, res, next) {
  try {
    const notes =
      typeof req.body?.consultationNotes === "string"
        ? req.body.consultationNotes.trim()
        : "";

    const appt = await withTransaction(async (client) => {
      const apptRes = await client.query(
        "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
        [req.params.id]
      );
      if (apptRes.rowCount === 0) {
        throw new AppError("Appointment not found", 404);
      }
      const row = apptRes.rows[0];

      if (row.doctor_id !== req.auth.sub) {
        throw new AppError(
          "Forbidden: cannot complete another doctor's appointment",
          403
        );
      }
      if (["CANCELLED", "NO_SHOW", "COMPLETED"].includes(row.queue_status)) {
        throw new AppError(
          `Cannot complete an appointment with status ${row.queue_status}`,
          400
        );
      }

      await client.query(
        `UPDATE appointments
         SET queue_status = 'COMPLETED',
             consultation_notes = CASE WHEN $1 <> '' THEN $1 ELSE consultation_notes END,
             updated_at = NOW()
         WHERE id = $2`,
        [notes, row.id]
      );

      await client.query(
        `UPDATE queue_states
         SET current_token = 0, updated_at = NOW()
         WHERE doctor_id = $1 AND slot_date = $2 AND current_token = $3`,
        [row.doctor_id, row.slot_date, row.token_number]
      );

      const doctorName = await getDoctorDisplayName(client, row.doctor_id);
      await createTokenNotification(client, {
        patientId: row.patient_id,
        appointmentId: row.id,
        doctorId: row.doctor_id,
        slotDate: row.slot_date,
        tokenNumber: row.token_number,
        eventType: "TOKEN_COMPLETED",
        title: `Token #${row.token_number} Completed`,
        message: `Your consultation with ${doctorName} is complete. Thank you for visiting!`,
      });

      if (row.queue_status === "IN_PROGRESS") {
        await notifyUpNextPatient(client, row.doctor_id, row.slot_date, doctorName);
      }

      return row;
    });

    emitQueueUpdate(appt.doctor_id, appt.slot_date);

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [appt.id]
    );

    return res.status(200).json({
      success: true,
      message: `Token #${appt.token_number} marked as Completed`,
      data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDoctorProfile(req, res, next) {
  try {
    const result = await query(
      `SELECT id, name, email, image, speciality, degree, experience, about,
              available, fees, avg_consult_mins, rating_avg, rating_count,
              address, slots_booked, created_at, updated_at
       FROM doctors WHERE id = $1`,
      [req.auth.sub]
    );
    if (result.rowCount === 0) {
      throw new AppError("Doctor not found", 404);
    }
    return res.status(200).json({
      success: true,
      message: "Doctor profile fetched",
      data: { doctor: mapDoctorRow(result.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDoctorProfile(req, res, next) {
  try {
    const existingRes = await query(
      "SELECT id, fees, avg_consult_mins, available, about, address FROM doctors WHERE id = $1",
      [req.auth.sub]
    );
    if (existingRes.rowCount === 0) {
      throw new AppError("Doctor not found", 404);
    }
    const existing = existingRes.rows[0];
    const { fees, avgConsultMins, available, about, address } = req.body;

    const nextAddress =
      address !== undefined
        ? {
            line1:
              address.line1 !== undefined
                ? address.line1
                : existing.address?.line1 || "",
            line2:
              address.line2 !== undefined
                ? address.line2
                : existing.address?.line2 || "",
          }
        : existing.address;

    const updated = await query(
      `UPDATE doctors
       SET fees = $1, avg_consult_mins = $2, available = $3, about = $4, address = $5::jsonb, updated_at = NOW()
       WHERE id = $6
       RETURNING id, name, email, image, speciality, degree, experience, about,
                 available, fees, avg_consult_mins, rating_avg, rating_count,
                 address, slots_booked, created_at, updated_at`,
      [
        fees ?? existing.fees,
        avgConsultMins ?? existing.avg_consult_mins,
        available ?? existing.available,
        about ?? existing.about,
        JSON.stringify(nextAddress),
        req.auth.sub,
      ]
    );

    return res.status(200).json({
      success: true,
      message: "Doctor profile updated",
      data: { doctor: mapDoctorRow(updated.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}
