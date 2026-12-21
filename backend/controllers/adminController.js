import bcrypt from "bcryptjs";
import { query } from "../db/postgres.js";
import {
  APPOINTMENT_WITH_RELATIONS_SELECT,
  mapAppointmentRow,
  mapDoctorRow,
} from "../db/mappers.js";
import { AppError } from "../middleware/errorHandler.js";

export async function getAdminDashboard(req, res, next) {
  try {
    const [countsRes, aggRes, latestRes] = await Promise.all([
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM doctors) AS doctors_count,
          (SELECT COUNT(*)::int FROM users) AS patients_count
      `),
      query(`
        SELECT
          COUNT(*)::int AS appointments_count,
          COUNT(*) FILTER (WHERE queue_status = 'WAITING')::int AS active_waiting_count,
          COUNT(*) FILTER (WHERE queue_status = 'COMPLETED')::int AS completed_count,
          COUNT(*) FILTER (WHERE queue_status = 'NO_SHOW')::int AS no_show_count,
          COUNT(*) FILTER (WHERE queue_status = 'CANCELLED')::int AS cancelled_count,
          COALESCE(SUM(amount) FILTER (WHERE payment_status = 'PAID' AND queue_status <> 'CANCELLED'), 0)::int AS total_revenue
        FROM appointments
      `),
      query(`
        ${APPOINTMENT_WITH_RELATIONS_SELECT}
        ORDER BY a.created_at DESC
        LIMIT 10
      `),
    ]);

    const doctorsCount = Number(countsRes.rows[0]?.doctors_count || 0);
    const patientsCount = Number(countsRes.rows[0]?.patients_count || 0);
    const agg = aggRes.rows[0] || {};
    const appointmentsCount = Number(agg.appointments_count || 0);
    const activeWaitingCount = Number(agg.active_waiting_count || 0);
    const completedCount = Number(agg.completed_count || 0);
    const noShowCount = Number(agg.no_show_count || 0);
    const totalRevenue = Number(agg.total_revenue || 0);

    const finalizedCount = completedCount + noShowCount + Number(agg.cancelled_count || 0);
    const completionRate =
      finalizedCount > 0
        ? Math.round((completedCount / finalizedCount) * 100)
        : 0;
    const noShowRate =
      finalizedCount > 0
        ? Math.round((noShowCount / finalizedCount) * 100)
        : 0;

    return res.status(200).json({
      success: true,
      message: "Admin dashboard fetched",
      data: {
        doctorsCount,
        appointmentsCount,
        patientsCount,
        activeWaitingCount,
        totalRevenue,
        completedCount,
        noShowCount,
        completionRate,
        noShowRate,
        latestAppointments: latestRes.rows.map(mapAppointmentRow),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createDoctor(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      speciality,
      degree,
      experience,
      about,
      fees,
      avgConsultMins,
      image,
      address,
      available,
    } = req.body;

    const normalizedEmail = email.toLowerCase();
    const existing = await query("SELECT id FROM doctors WHERE email = $1", [
      normalizedEmail,
    ]);
    if (existing.rowCount > 0) {
      throw new AppError("A doctor with this email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarUrl =
      image && image.trim()
        ? image.trim()
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(
            name
          )}&background=EEF4F9&color=0B3B8C&size=256&bold=true`;

    const created = await query(
      `INSERT INTO doctors (name, email, password_hash, image, speciality, degree, experience, about, fees, avg_consult_mins, address, available)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12)
       RETURNING id, name, email, image, speciality, degree, experience, about,
                 available, fees, avg_consult_mins, rating_avg, rating_count,
                 address, slots_booked, created_at, updated_at`,
      [
        name,
        normalizedEmail,
        passwordHash,
        avatarUrl,
        speciality,
        degree,
        experience,
        about,
        fees,
        avgConsultMins,
        JSON.stringify(address || { line1: "", line2: "" }),
        available,
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Doctor added successfully",
      data: { doctor: mapDoctorRow(created.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAllDoctors(req, res, next) {
  try {
    const result = await query(
      `SELECT id, name, email, image, speciality, degree, experience, about,
              available, fees, avg_consult_mins, rating_avg, rating_count,
              address, slots_booked, created_at, updated_at
       FROM doctors ORDER BY created_at DESC`
    );

    return res.status(200).json({
      success: true,
      message: "All doctors fetched",
      data: { doctors: result.rows.map(mapDoctorRow) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleDoctorAvailability(req, res, next) {
  try {
    const existing = await query(
      "SELECT id, available FROM doctors WHERE id = $1",
      [req.params.id]
    );
    if (existing.rowCount === 0) {
      throw new AppError("Doctor not found", 404);
    }

    const nextAvailable =
      typeof req.body?.available === "boolean"
        ? req.body.available
        : !existing.rows[0].available;

    const updated = await query(
      `UPDATE doctors SET available = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, email, image, speciality, degree, experience, about,
                 available, fees, avg_consult_mins, rating_avg, rating_count,
                 address, slots_booked, created_at, updated_at`,
      [nextAvailable, req.params.id]
    );

    const doctor = mapDoctorRow(updated.rows[0]);

    return res.status(200).json({
      success: true,
      message: `Doctor marked as ${doctor.available ? "Available" : "Unavailable"}`,
      data: { doctor },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAllAppointments(req, res, next) {
  try {
    const result = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT}
       ORDER BY a.created_at DESC`
    );

    return res.status(200).json({
      success: true,
      message: "All appointments fetched",
      data: { appointments: result.rows.map(mapAppointmentRow) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyAppointmentPaymentAdmin(req, res, next) {
  try {
    const { paymentStatus, paymentReference } = req.body;
    const apptRes = await query(
      "SELECT id, queue_status, razorpay_payment_id FROM appointments WHERE id = $1",
      [req.params.id]
    );
    if (apptRes.rowCount === 0) {
      throw new AppError("Appointment not found", 404);
    }
    const appt = apptRes.rows[0];
    if (["CANCELLED", "NO_SHOW"].includes(appt.queue_status)) {
      throw new AppError(
        "Cannot update payment status for a cancelled or no-show appointment",
        400
      );
    }

    const nextRef =
      paymentReference !== undefined && paymentReference.trim() !== ""
        ? paymentReference.trim()
        : appt.razorpay_payment_id;

    await query(
      `UPDATE appointments
       SET payment_status = $1,
           razorpay_payment_id = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [paymentStatus, nextRef || null, appt.id]
    );

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [appt.id]
    );

    return res.status(200).json({
      success: true,
      message:
        paymentStatus === "PAID"
          ? "Appointment marked as PAID"
          : "Appointment payment reset to PENDING",
      data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}
