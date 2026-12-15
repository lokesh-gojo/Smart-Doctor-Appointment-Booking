import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import QueueState from "../models/QueueState.js";
import { AppError } from "../middleware/errorHandler.js";

export async function bookAppointment(req, res, next) {
  let slotReserved = false;
  const { doctorId, slotDate, slotTime } = req.body;
  const patientId = req.auth.sub;

  try {
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }
    if (!doctor.available) {
      throw new AppError("Doctor is currently unavailable for appointments", 400);
    }

    // Reserve slot atomically on Doctor.slotsBooked.<slotDate>
    const slotKey = `slotsBooked.${slotDate}`;
    const reservedDoctor = await Doctor.findOneAndUpdate(
      { _id: doctorId, [slotKey]: { $ne: slotTime } },
      { $addToSet: { [slotKey]: slotTime } },
      { new: true }
    );

    if (!reservedDoctor) {
      throw new AppError("Selected slot is already booked", 409);
    }
    slotReserved = true;

    // Also verify no active/completed Appointment exists (handles legacy/inconsistent state)
    const existingAppt = await Appointment.findOne({
      doctorId,
      slotDate,
      slotTime,
      queueStatus: { $in: ["WAITING", "IN_PROGRESS", "COMPLETED"] },
    });
    if (existingAppt) {
      throw new AppError("Selected slot is already booked", 409);
    }

    // Atomically issue next token number for (doctorId, slotDate)
    const queueState = await QueueState.findOneAndUpdate(
      { doctorId, slotDate },
      { $inc: { lastTokenIssued: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const tokenNumber = queueState.lastTokenIssued;

    const created = await Appointment.create({
      patientId,
      doctorId,
      slotDate,
      slotTime,
      amount: doctor.fees,
      tokenNumber,
      paymentStatus: "PENDING",
      queueStatus: "WAITING",
    });

    const appointment = await Appointment.findById(created._id)
      .populate("doctorId", "name speciality degree image address fees avgConsultMins available")
      .populate("patientId", "name email phone");

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      data: {
        appointment,
        tokenNumber,
      },
    });
  } catch (err) {
    if (slotReserved && (err?.code === 11000 || err instanceof AppError)) {
      try {
        await Doctor.findByIdAndUpdate(doctorId, {
          $pull: { [`slotsBooked.${slotDate}`]: slotTime },
        });
      } catch {
        // Ignore rollback failure
      }
    }
    if (err?.code === 11000) {
      return next(new AppError("Selected slot is already booked", 409));
    }
    return next(err);
  }
}

export async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.auth.sub })
      .populate(
        "doctorId",
        "name speciality degree image address fees avgConsultMins available"
      )
      .sort({ createdAt: -1 });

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
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    if (
      req.auth.role === "patient" &&
      String(appointment.patientId) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: you can only cancel your own appointments", 403);
    }

    if (
      req.auth.role === "doctor" &&
      String(appointment.doctorId) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: you can only cancel your own appointments", 403);
    }

    if (appointment.queueStatus === "CANCELLED") {
      throw new AppError("Appointment is already cancelled", 400);
    }

    if (["COMPLETED", "NO_SHOW"].includes(appointment.queueStatus)) {
      throw new AppError(
        `Cannot cancel an appointment with status ${appointment.queueStatus}`,
        400
      );
    }

    appointment.queueStatus = "CANCELLED";
    if (appointment.paymentStatus === "PAID") {
      appointment.paymentStatus = "REFUNDED";
    }
    await appointment.save();

    // Release slot in Doctor.slotsBooked
    await Doctor.findByIdAndUpdate(appointment.doctorId, {
      $pull: { [`slotsBooked.${appointment.slotDate}`]: appointment.slotTime },
    });

    // Reset currentToken if this cancelled appointment was somehow marked current
    await QueueState.findOneAndUpdate(
      {
        doctorId: appointment.doctorId,
        slotDate: appointment.slotDate,
        currentToken: appointment.tokenNumber,
      },
      { $set: { currentToken: 0 } }
    );

    const updated = await Appointment.findById(appointment._id)
      .populate("doctorId", "name speciality degree image address fees avgConsultMins")
      .populate("patientId", "name email phone");

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled and slot released",
      data: { appointment: updated },
    });
  } catch (err) {
    return next(err);
  }
}
