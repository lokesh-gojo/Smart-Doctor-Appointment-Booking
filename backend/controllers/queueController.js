import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import QueueState from "../models/QueueState.js";
import { AppError } from "../middleware/errorHandler.js";
import { emitQueueUpdate, subscribeQueueUpdate } from "../utils/queueEvents.js";

function resolveDoctorId(req) {
  if (req.auth.role === "doctor") {
    return req.auth.sub;
  }
  if (req.body.doctorId) {
    return req.body.doctorId;
  }
  throw new AppError("doctorId is required for admin queue operations", 400);
}

function maskPatientName(appt) {
  const raw = appt.patientId?.name || appt.walkInName || "Guest";
  const parts = raw.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

async function buildQueueStatusPayload(appointmentId) {
  const appointment = await Appointment.findById(appointmentId).populate(
    "doctorId",
    "name speciality avgConsultMins image"
  );

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  const queueState = await QueueState.findOne({
    doctorId: appointment.doctorId._id,
    slotDate: appointment.slotDate,
  });

  const currentToken = queueState?.currentToken || 0;
  const delayMinutes = queueState?.delayMinutes || 0;
  const lastTokenIssued = queueState?.lastTokenIssued || appointment.tokenNumber;

  let patientsAhead = 0;
  let estimatedWaitMins = 0;

  if (appointment.queueStatus === "WAITING") {
    patientsAhead = await Appointment.countDocuments({
      doctorId: appointment.doctorId._id,
      slotDate: appointment.slotDate,
      queueStatus: "WAITING",
      tokenNumber: { $lt: appointment.tokenNumber },
    });
    estimatedWaitMins =
      patientsAhead * appointment.doctorId.avgConsultMins + delayMinutes;
  }

  return {
    appointment,
    payload: {
      appointmentId: appointment._id,
      tokenNumber: appointment.tokenNumber,
      queueStatus: appointment.queueStatus,
      currentToken,
      lastTokenIssued,
      patientsAhead,
      delayMinutes,
      estimatedWaitMins,
      avgConsultMins: appointment.doctorId.avgConsultMins,
      slotDate: appointment.slotDate,
      slotTime: appointment.slotTime,
      doctor: {
        _id: appointment.doctorId._id,
        name: appointment.doctorId.name,
        speciality: appointment.doctorId.speciality,
        image: appointment.doctorId.image,
      },
    },
  };
}

export async function getQueueStatus(req, res, next) {
  try {
    const { appointment, payload } = await buildQueueStatusPayload(
      req.params.appointmentId
    );

    if (
      req.auth.role === "patient" &&
      String(appointment.patientId) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: cannot view queue status for another patient", 403);
    }

    if (
      req.auth.role === "doctor" &&
      String(appointment.doctorId._id) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: appointment belongs to another doctor", 403);
    }

    return res.status(200).json({
      success: true,
      message: "Live queue status fetched",
      data: payload,
    });
  } catch (err) {
    return next(err);
  }
}

export async function streamQueueStatus(req, res, next) {
  try {
    const { appointmentId } = req.params;
    const { appointment, payload } = await buildQueueStatusPayload(appointmentId);

    if (
      req.auth.role === "patient" &&
      String(appointment.patientId) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: cannot stream queue status for another patient", 403);
    }

    if (
      req.auth.role === "doctor" &&
      String(appointment.doctorId._id) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: appointment belongs to another doctor", 403);
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = (data) => {
      res.write(`event: status\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent(payload);

    const unsubscribe = subscribeQueueUpdate(
      appointment.doctorId._id,
      appointment.slotDate,
      async () => {
        try {
          const latest = await buildQueueStatusPayload(appointmentId);
          sendEvent(latest.payload);
        } catch {
          // Ignore transient stream errors
        }
      }
    );

    const heartbeat = setInterval(() => {
      res.write(`: ping\n\n`);
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicLobbyDisplay(req, res, next) {
  try {
    const { doctorId, date } = req.params;
    const doctor = await Doctor.findById(doctorId).select(
      "name speciality degree avgConsultMins available image"
    );
    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }

    const queueState = (await QueueState.findOne({ doctorId, slotDate: date })) || {
      doctorId,
      slotDate: date,
      currentToken: 0,
      lastTokenIssued: 0,
      delayMinutes: 0,
    };

    const appointments = await Appointment.find({
      doctorId,
      slotDate: date,
      queueStatus: { $in: ["WAITING", "IN_PROGRESS"] },
    })
      .populate("patientId", "name")
      .sort({ tokenNumber: 1 });

    const tokens = appointments.map((appt) => ({
      tokenNumber: appt.tokenNumber,
      queueStatus: appt.queueStatus,
      slotTime: appt.slotTime,
      visitType: appt.visitType || "ONLINE",
      maskedName: maskPatientName(appt),
    }));

    return res.status(200).json({
      success: true,
      message: "Lobby display data fetched",
      data: {
        doctor,
        queueState,
        tokens,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDoctorQueue(req, res, next) {
  try {
    const { doctorId, date } = req.params;

    if (req.auth.role === "doctor" && doctorId !== req.auth.sub) {
      throw new AppError("Forbidden: cannot inspect another doctor's queue", 403);
    }

    const queueStateDoc = await QueueState.findOne({ doctorId, slotDate: date });
    const queueState = queueStateDoc || {
      doctorId,
      slotDate: date,
      currentToken: 0,
      lastTokenIssued: 0,
      delayMinutes: 0,
    };

    const appointments = await Appointment.find({
      doctorId,
      slotDate: date,
    })
      .populate("patientId", "name email phone gender dob")
      .sort({ tokenNumber: 1 });

    return res.status(200).json({
      success: true,
      message: "Doctor queue fetched",
      data: {
        queueState,
        appointments,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function addWalkInPatient(req, res, next) {
  try {
    const doctorId = resolveDoctorId(req);
    const { slotDate, walkInName, walkInPhone = "", reason = "" } = req.body;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      throw new AppError("Doctor not found", 404);
    }

    const queueState = await QueueState.findOneAndUpdate(
      { doctorId, slotDate },
      { $inc: { lastTokenIssued: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const tokenNumber = queueState.lastTokenIssued;

    const appointment = await Appointment.create({
      patientId: null,
      visitType: "WALK_IN",
      walkInName,
      walkInPhone,
      reason,
      doctorId,
      slotDate,
      slotTime: `Walk-In #${tokenNumber}`,
      amount: doctor.fees,
      paymentStatus: "PENDING",
      tokenNumber,
      queueStatus: "WAITING",
    });

    emitQueueUpdate(doctorId, slotDate);

    return res.status(201).json({
      success: true,
      message: `Walk-in patient ${walkInName} issued Token #${tokenNumber}`,
      data: { appointment, tokenNumber },
    });
  } catch (err) {
    return next(err);
  }
}

export async function advanceQueue(req, res, next) {
  try {
    const doctorId = resolveDoctorId(req);
    const { slotDate } = req.body;

    await Appointment.updateMany(
      { doctorId, slotDate, queueStatus: "IN_PROGRESS" },
      { $set: { queueStatus: "COMPLETED" } }
    );

    const nextAppt = await Appointment.findOneAndUpdate(
      { doctorId, slotDate, queueStatus: "WAITING" },
      { $set: { queueStatus: "IN_PROGRESS" } },
      { sort: { tokenNumber: 1 }, new: true }
    ).populate("patientId", "name email phone");

    const currentToken = nextAppt ? nextAppt.tokenNumber : 0;

    const queueState = await QueueState.findOneAndUpdate(
      { doctorId, slotDate },
      { $set: { currentToken } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    emitQueueUpdate(doctorId, slotDate);

    return res.status(200).json({
      success: true,
      message: nextAppt
        ? `Now serving Token #${nextAppt.tokenNumber}`
        : "Queue completed — no waiting patients remaining",
      data: {
        queueState,
        activeAppointment: nextAppt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDelay(req, res, next) {
  try {
    const doctorId = resolveDoctorId(req);
    const { slotDate, delayMinutes } = req.body;

    const queueState = await QueueState.findOneAndUpdate(
      { doctorId, slotDate },
      { $set: { delayMinutes } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    emitQueueUpdate(doctorId, slotDate);

    return res.status(200).json({
      success: true,
      message:
        delayMinutes > 0
          ? `Delay updated to ${delayMinutes} mins`
          : "Delay reset to 0 mins",
      data: { queueState },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNoShow(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.appointmentId);
    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    if (
      req.auth.role === "doctor" &&
      String(appointment.doctorId) !== req.auth.sub
    ) {
      throw new AppError("Forbidden: appointment belongs to another doctor", 403);
    }

    if (["CANCELLED", "COMPLETED", "NO_SHOW"].includes(appointment.queueStatus)) {
      throw new AppError(
        `Cannot mark appointment as no-show from status ${appointment.queueStatus}`,
        400
      );
    }

    appointment.queueStatus = "NO_SHOW";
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

    return res.status(200).json({
      success: true,
      message: `Token #${appointment.tokenNumber} marked as No-Show`,
      data: { appointment },
    });
  } catch (err) {
    return next(err);
  }
}
