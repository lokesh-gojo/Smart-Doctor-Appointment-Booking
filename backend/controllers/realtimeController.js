import { query } from "../db/postgres.js";
import { AppError } from "../middleware/errorHandler.js";
import {
  isRealtimeConfigured,
  sealAnnouncementsQuery,
  sealPatientNotificationsQuery,
} from "../services/realtimeService.js";

function resolveDoctorId(req) {
  if (req.auth.role === "doctor") {
    return req.auth.sub;
  }
  if (req.body.doctorId) {
    return req.body.doctorId;
  }
  throw new AppError("doctorId is required for admin announcement writes", 400);
}

export async function sealDoctorAnnouncements(req, res, next) {
  try {
    if (!isRealtimeConfigured()) {
      throw new AppError("Neon Realtime is not configured on this server", 503);
    }

    const { doctorId, slotDate } = req.body;
    if (req.auth.role === "doctor" && doctorId !== req.auth.sub) {
      throw new AppError("Forbidden: cannot seal another doctor's live feed", 403);
    }

    const docRes = await query("SELECT id FROM doctors WHERE id = $1", [doctorId]);
    if (docRes.rowCount === 0) {
      throw new AppError("Doctor not found", 404);
    }

    const sealedQuery = await sealAnnouncementsQuery(doctorId, slotDate);
    return res.status(200).json(sealedQuery);
  } catch (err) {
    return next(err);
  }
}

export async function postDoctorAnnouncement(req, res, next) {
  try {
    const doctorId = resolveDoctorId(req);
    const { slotDate, title, message, level = "INFO" } = req.body;

    const docRes = await query("SELECT id FROM doctors WHERE id = $1", [doctorId]);
    if (docRes.rowCount === 0) {
      throw new AppError("Doctor not found", 404);
    }

    const createdRes = await query(
      `INSERT INTO queue_announcements (doctor_id, slot_date, title, message, level, created_by_role)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, doctor_id, slot_date, title, message, level, created_by_role, created_at,
                 pg_current_xact_id()::text AS txid`,
      [doctorId, slotDate, title, message, level, req.auth.role]
    );

    const row = createdRes.rows[0];
    return res.status(201).json({
      success: true,
      kind: "committed",
      txid: row.txid,
      message: "Live announcement published",
      data: {
        announcement: {
          id: row.id,
          doctorId: row.doctor_id,
          slotDate: row.slot_date,
          title: row.title,
          message: row.message,
          level: row.level,
          createdByRole: row.created_by_role,
          createdAt: row.created_at,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function sealMyNotifications(req, res, next) {
  try {
    if (!isRealtimeConfigured()) {
      throw new AppError("Neon Realtime is not configured on this server", 503);
    }
    const sealedQuery = await sealPatientNotificationsQuery(req.auth.sub);
    return res.status(200).json(sealedQuery);
  } catch (err) {
    return next(err);
  }
}

export async function getMyNotifications(req, res, next) {
  try {
    const listRes = await query(
      `SELECT id, patient_id, appointment_id, doctor_id, slot_date, token_number,
              event_type, title, message, is_read, created_at
       FROM token_notifications
       WHERE patient_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [req.auth.sub]
    );
    const notifications = listRes.rows;
    const unreadCount = notifications.filter((n) => !n.is_read).length;

    return res.status(200).json({
      success: true,
      message: "Token notifications fetched",
      data: { notifications, unreadCount },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const updatedRes = await query(
      `UPDATE token_notifications
       SET is_read = TRUE
       WHERE id = $1 AND patient_id = $2
       RETURNING id, pg_current_xact_id()::text AS txid`,
      [req.params.id, req.auth.sub]
    );
    if (updatedRes.rowCount === 0) {
      return res.status(200).json({
        success: true,
        kind: "unchanged",
        message: "Notification already read or not found",
      });
    }
    return res.status(200).json({
      success: true,
      kind: "committed",
      txid: updatedRes.rows[0].txid,
      message: "Notification marked read",
    });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    const updatedRes = await query(
      `UPDATE token_notifications
       SET is_read = TRUE
       WHERE patient_id = $1 AND is_read = FALSE
       RETURNING id, pg_current_xact_id()::text AS txid`,
      [req.auth.sub]
    );
    if (updatedRes.rowCount === 0) {
      return res.status(200).json({
        success: true,
        kind: "unchanged",
        message: "No unread notifications",
      });
    }
    return res.status(200).json({
      success: true,
      kind: "committed",
      txid: updatedRes.rows[0].txid,
      updatedCount: updatedRes.rowCount,
      message: "All notifications marked read",
    });
  } catch (err) {
    return next(err);
  }
}
