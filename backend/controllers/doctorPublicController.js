import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import { AppError } from "../middleware/errorHandler.js";

function maskName(name = "Patient") {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || "Patient";
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

export async function listDoctors(req, res, next) {
  try {
    const { speciality } = req.query;
    const filter = {};
    if (speciality && speciality !== "All") {
      filter.speciality = speciality;
    }

    const doctors = await Doctor.find(filter)
      .select("-passwordHash")
      .sort({ createdAt: 1 });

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
    const doctor = await Doctor.findById(req.params.id).select("-passwordHash");
    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }

    const ratedAppointments = await Appointment.find({
      doctorId: doctor._id,
      rating: { $ne: null },
    })
      .populate("patientId", "name")
      .select("rating reviewText slotDate createdAt patientId walkInName")
      .sort({ updatedAt: -1 })
      .limit(10);

    const reviews = ratedAppointments.map((appt) => ({
      _id: appt._id,
      patientName: maskName(appt.patientId?.name || appt.walkInName || "Patient"),
      rating: appt.rating,
      reviewText: appt.reviewText || "",
      slotDate: appt.slotDate,
      createdAt: appt.createdAt,
    }));

    return res.status(200).json({
      success: true,
      message: "Doctor fetched",
      data: { doctor, reviews },
    });
  } catch (err) {
    return next(err);
  }
}
