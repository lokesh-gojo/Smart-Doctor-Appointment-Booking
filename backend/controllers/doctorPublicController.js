import Doctor from "../models/Doctor.js";
import { AppError } from "../middleware/errorHandler.js";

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

    return res.status(200).json({
      success: true,
      message: "Doctor fetched",
      data: { doctor },
    });
  } catch (err) {
    return next(err);
  }
}
