import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import QueueState from "../models/QueueState.js";
import { AppError } from "../middleware/errorHandler.js";
import { emitQueueUpdate } from "../utils/queueEvents.js";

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

    const doctor = await Doctor.findById(doctorId).select("-passwordHash");
    if (!doctor) {
      throw new AppError("Doctor profile not found", 404);
    }

    const appointments = await Appointment.find({ doctorId })
      .populate("patientId", "name email phone gender dob image")
      .sort({ createdAt: -1 });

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
      finalized > 0 ? Math.round((completedCount / finalized) * 100) : 100;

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

    const todayQueueState = await QueueState.findOne({
      doctorId,
      slotDate: today,
    });

    return res.status(200).json({
      success: true,
      message: "Doctor dashboard fetched",
      data: {
        doctor,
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
          currentToken: todayQueueState?.currentToken || 0,
          delayMinutes: todayQueueState?.delayMinutes || 0,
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
    const appointments = await Appointment.find({ doctorId: req.auth.sub })
      .populate("patientId", "name email phone gender dob image")
      .sort({ slotDate: -1, tokenNumber: 1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Doctor appointments fetched",
      data: { appointments },
    });
  } catch (err) {
    return next(err);
  }
}

export async function completeAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    if (String(appointment.doctorId) !== req.auth.sub) {
      throw new AppError("Forbidden: cannot complete another doctor's appointment", 403);
    }

    if (["CANCELLED", "NO_SHOW"].includes(appointment.queueStatus)) {
      throw new AppError(
        `Cannot complete an appointment with status ${appointment.queueStatus}`,
        400
      );
    }

    const notes =
      typeof req.body?.consultationNotes === "string"
        ? req.body.consultationNotes.trim()
        : "";
    if (notes) {
      appointment.consultationNotes = notes;
    }

    appointment.queueStatus = "COMPLETED";
    await appointment.save();

    await QueueState.findOneAndUpdate(
      {
        doctorId: appointment.doctorId,
        slotDate: appointment.slotDate,
        currentToken: appointment.tokenNumber,
      },
      { $set: { currentToken: 0 } }
    );

    emitQueueUpdate(appointment.doctorId, appointment.slotDate);

    const updated = await Appointment.findById(appointment._id).populate(
      "patientId",
      "name email phone gender dob"
    );

    return res.status(200).json({
      success: true,
      message: `Token #${appointment.tokenNumber} marked as Completed`,
      data: { appointment: updated },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDoctorProfile(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.auth.sub).select("-passwordHash");
    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }
    return res.status(200).json({
      success: true,
      message: "Doctor profile fetched",
      data: { doctor },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDoctorProfile(req, res, next) {
  try {
    const { fees, avgConsultMins, available, about, address } = req.body;
    const updates = {};

    if (fees !== undefined) updates.fees = fees;
    if (avgConsultMins !== undefined) updates.avgConsultMins = avgConsultMins;
    if (available !== undefined) updates.available = available;
    if (about !== undefined) updates.about = about;

    if (address !== undefined) {
      const existing = await Doctor.findById(req.auth.sub);
      if (!existing) {
        throw new AppError("Doctor not found", 404);
      }
      updates.address = {
        line1: address.line1 !== undefined ? address.line1 : existing.address?.line1 || "",
        line2: address.line2 !== undefined ? address.line2 : existing.address?.line2 || "",
      };
    }

    const doctor = await Doctor.findByIdAndUpdate(
      req.auth.sub,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-passwordHash");

    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }

    return res.status(200).json({
      success: true,
      message: "Doctor profile updated",
      data: { doctor },
    });
  } catch (err) {
    return next(err);
  }
}
