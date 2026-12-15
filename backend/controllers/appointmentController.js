import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import QueueState from "../models/QueueState.js";
import { AppError } from "../middleware/errorHandler.js";
import { emitQueueUpdate } from "../utils/queueEvents.js";

export async function bookAppointment(req, res, next) {
  let slotReserved = false;
  const { doctorId, slotDate, slotTime, reason = "" } = req.body;
  const patientId = req.auth.sub;

  try {
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }
    if (!doctor.available) {
      throw new AppError("Doctor is currently unavailable for appointments", 400);
    }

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

    const existingAppt = await Appointment.findOne({
      doctorId,
      slotDate,
      slotTime,
      queueStatus: { $in: ["WAITING", "IN_PROGRESS", "COMPLETED"] },
    });
    if (existingAppt) {
      throw new AppError("Selected slot is already booked", 409);
    }

    const queueState = await QueueState.findOneAndUpdate(
      { doctorId, slotDate },
      { $inc: { lastTokenIssued: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const tokenNumber = queueState.lastTokenIssued;

    const created = await Appointment.create({
      patientId,
      visitType: "ONLINE",
      reason,
      doctorId,
      slotDate,
      slotTime,
      amount: doctor.fees,
      tokenNumber,
      paymentStatus: "PENDING",
      queueStatus: "WAITING",
    });

    const appointment = await Appointment.findById(created._id)
      .populate("doctorId", "name speciality degree image address fees avgConsultMins available ratingAvg ratingCount")
      .populate("patientId", "name email phone");

    emitQueueUpdate(doctorId, slotDate);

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
        "name speciality degree image address fees avgConsultMins available ratingAvg ratingCount"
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

    if (appointment.visitType !== "WALK_IN") {
      await Doctor.findByIdAndUpdate(appointment.doctorId, {
        $pull: { [`slotsBooked.${appointment.slotDate}`]: appointment.slotTime },
      });
    }

    await QueueState.findOneAndUpdate(
      {
        doctorId: appointment.doctorId,
        slotDate: appointment.slotDate,
        currentToken: appointment.tokenNumber,
      },
      { $set: { currentToken: 0 } }
    );

    emitQueueUpdate(appointment.doctorId, appointment.slotDate);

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

export async function rescheduleAppointment(req, res, next) {
  let newSlotReserved = false;
  let doctorIdStr = "";
  const { slotDate: newDate, slotTime: newTime } = req.body;

  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    if (
      req.auth.role === "patient" &&
      String(appointment.patientId) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: you can only reschedule your own appointments", 403);
    }

    if (appointment.visitType === "WALK_IN") {
      throw new AppError("Walk-in tokens cannot be rescheduled to future slots", 400);
    }

    if (appointment.queueStatus !== "WAITING") {
      throw new AppError("Only waiting appointments can be rescheduled", 400);
    }

    if (appointment.slotDate === newDate && appointment.slotTime === newTime) {
      throw new AppError("Please pick a different date or time slot", 400);
    }

    doctorIdStr = String(appointment.doctorId);
    const doctor = await Doctor.findById(doctorIdStr);
    if (!doctor || !doctor.available) {
      throw new AppError("Doctor is currently unavailable for rescheduling", 400);
    }

    const newSlotKey = `slotsBooked.${newDate}`;
    const reserved = await Doctor.findOneAndUpdate(
      { _id: doctorIdStr, [newSlotKey]: { $ne: newTime } },
      { $addToSet: { [newSlotKey]: newTime } },
      { new: true }
    );

    if (!reserved) {
      throw new AppError("Target slot is already booked", 409);
    }
    newSlotReserved = true;

    const oldDate = appointment.slotDate;
    const oldTime = appointment.slotTime;

    if (newDate !== oldDate) {
      const nextQueue = await QueueState.findOneAndUpdate(
        { doctorId: doctorIdStr, slotDate: newDate },
        { $inc: { lastTokenIssued: 1 } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      appointment.tokenNumber = nextQueue.lastTokenIssued;
    }

    appointment.slotDate = newDate;
    appointment.slotTime = newTime;
    await appointment.save();

    await Doctor.findByIdAndUpdate(doctorIdStr, {
      $pull: { [`slotsBooked.${oldDate}`]: oldTime },
    });

    emitQueueUpdate(doctorIdStr, oldDate);
    if (newDate !== oldDate) {
      emitQueueUpdate(doctorIdStr, newDate);
    }

    const updated = await Appointment.findById(appointment._id)
      .populate("doctorId", "name speciality degree image address fees avgConsultMins ratingAvg ratingCount")
      .populate("patientId", "name email phone");

    return res.status(200).json({
      success: true,
      message: `Rescheduled to ${newDate} at ${newTime} (Token #${appointment.tokenNumber})`,
      data: { appointment: updated },
    });
  } catch (err) {
    if (newSlotReserved && doctorIdStr) {
      try {
        await Doctor.findByIdAndUpdate(doctorIdStr, {
          $pull: { [`slotsBooked.${newDate}`]: newTime },
        });
      } catch {
        // Ignore rollback failure
      }
    }
    if (err?.code === 11000) {
      return next(new AppError("Target slot is already booked", 409));
    }
    return next(err);
  }
}

export async function reviewAppointment(req, res, next) {
  try {
    const { rating, reviewText = "" } = req.body;
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    if (String(appointment.patientId) !== req.auth.sub) {
      throw new AppError("Forbidden: you can only review your own appointments", 403);
    }

    if (appointment.queueStatus !== "COMPLETED") {
      throw new AppError("You can rate a doctor only after consultation is completed", 400);
    }

    if (appointment.rating !== null) {
      throw new AppError("You have already submitted a rating for this appointment", 409);
    }

    appointment.rating = rating;
    appointment.reviewText = reviewText;
    await appointment.save();

    const stats = await Appointment.aggregate([
      {
        $match: {
          doctorId: appointment.doctorId,
          rating: { $ne: null },
        },
      },
      {
        $group: {
          _id: "$doctorId",
          avg: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ]);

    const ratingAvg = stats[0] ? Number(stats[0].avg.toFixed(1)) : rating;
    const ratingCount = stats[0] ? stats[0].count : 1;

    await Doctor.findByIdAndUpdate(appointment.doctorId, {
      $set: { ratingAvg, ratingCount },
    });

    const updated = await Appointment.findById(appointment._id).populate(
      "doctorId",
      "name speciality degree image address fees avgConsultMins ratingAvg ratingCount"
    );

    return res.status(200).json({
      success: true,
      message: "Thank you for rating your consultation",
      data: { appointment: updated, ratingAvg, ratingCount },
    });
  } catch (err) {
    return next(err);
  }
}
