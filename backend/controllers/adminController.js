import bcrypt from "bcryptjs";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";
import Appointment from "../models/Appointment.js";
import { AppError } from "../middleware/errorHandler.js";

const DEFAULT_DOCTOR_AVATAR =
  "https://ui-avatars.com/api/?name=Doctor&background=EAEFFF&color=5F6FFF&size=256&bold=true";

export async function getAdminDashboard(req, res, next) {
  try {
    const [
      doctorsCount,
      allAppointments,
      patientsCount,
      latestAppointments,
    ] = await Promise.all([
      Doctor.countDocuments(),
      Appointment.find().select("amount paymentStatus queueStatus"),
      User.countDocuments(),
      Appointment.find()
        .populate("patientId", "name email phone dob image")
        .populate("doctorId", "name speciality image fees")
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    const appointmentsCount = allAppointments.length;
    let activeWaitingCount = 0;
    let completedCount = 0;
    let noShowCount = 0;
    let totalRevenue = 0;

    for (const appt of allAppointments) {
      if (appt.queueStatus === "WAITING") activeWaitingCount += 1;
      if (appt.queueStatus === "COMPLETED") completedCount += 1;
      if (appt.queueStatus === "NO_SHOW") noShowCount += 1;
      if (appt.paymentStatus === "PAID" && appt.queueStatus !== "CANCELLED") {
        totalRevenue += appt.amount;
      }
    }

    const completionRate =
      appointmentsCount > 0
        ? Math.round((completedCount / appointmentsCount) * 100)
        : 0;
    const noShowRate =
      appointmentsCount > 0
        ? Math.round((noShowCount / appointmentsCount) * 100)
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
        latestAppointments,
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

    const existing = await Doctor.findOne({ email });
    if (existing) {
      throw new AppError("A doctor with this email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarUrl =
      image && image.trim()
        ? image.trim()
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(
            name
          )}&background=EAEFFF&color=5F6FFF&size=256&bold=true` || DEFAULT_DOCTOR_AVATAR;

    const created = await Doctor.create({
      name,
      email,
      passwordHash,
      image: avatarUrl,
      speciality,
      degree,
      experience,
      about,
      fees,
      avgConsultMins,
      address,
      available,
    });

    const doctor = await Doctor.findById(created._id).select("-passwordHash");

    return res.status(201).json({
      success: true,
      message: "Doctor added successfully",
      data: { doctor },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAllDoctors(req, res, next) {
  try {
    const doctors = await Doctor.find()
      .select("-passwordHash")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "All doctors fetched",
      data: { doctors },
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleDoctorAvailability(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id).select("-passwordHash");
    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }

    doctor.available =
      typeof req.body?.available === "boolean"
        ? req.body.available
        : !doctor.available;
    await doctor.save();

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
    const appointments = await Appointment.find()
      .populate("patientId", "name email phone dob gender image")
      .populate("doctorId", "name speciality image fees")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "All appointments fetched",
      data: { appointments },
    });
  } catch (err) {
    return next(err);
  }
}
