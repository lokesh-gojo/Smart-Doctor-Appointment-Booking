import { query } from "../db/postgres.js";
import { mapDoctorRow } from "../db/mappers.js";
import { AppError } from "../middleware/errorHandler.js";

function maskName(name = "Patient") {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || "Patient";
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

export async function listDoctors(req, res, next) {
  try {
    const { speciality } = req.query;
    const hasFilter = speciality && speciality !== "All";

    const sql = `
      SELECT id, name, email, image, speciality, degree, experience, about,
             available, fees, avg_consult_mins, rating_avg, rating_count,
             address, slots_booked, created_at, updated_at
      FROM doctors
      ${hasFilter ? "WHERE speciality = $1" : ""}
      ORDER BY created_at ASC
    `;

    const result = await query(sql, hasFilter ? [speciality] : []);
    const doctors = result.rows.map(mapDoctorRow);

    return res.status(200).json({
      success: true,
      message: "Doctors fetched",
      data: { doctors },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDoctorById(req, res, next) {
  try {
    const docResult = await query(
      `SELECT id, name, email, image, speciality, degree, experience, about,
              available, fees, avg_consult_mins, rating_avg, rating_count,
              address, slots_booked, created_at, updated_at
       FROM doctors WHERE id = $1`,
      [req.params.id]
    );
    if (docResult.rowCount === 0) {
      throw new AppError("Doctor not found", 404);
    }

    const revResult = await query(
      `SELECT a.id, a.rating, a.review_text, a.slot_date, a.created_at, a.walk_in_name,
              u.name AS patient_name
       FROM appointments a
       LEFT JOIN users u ON u.id = a.patient_id
       WHERE a.doctor_id = $1 AND a.rating IS NOT NULL
       ORDER BY a.updated_at DESC
       LIMIT 10`,
      [req.params.id]
    );

    const reviews = revResult.rows.map((r) => ({
      _id: r.id,
      patientName: maskName(r.patient_name || r.walk_in_name || "Patient"),
      rating: Number(r.rating),
      reviewText: r.review_text || "",
      slotDate: r.slot_date,
      createdAt: r.created_at,
    }));

    return res.status(200).json({
      success: true,
      message: "Doctor fetched",
      data: { doctor: mapDoctorRow(docResult.rows[0]), reviews },
    });
  } catch (err) {
    return next(err);
  }
}
