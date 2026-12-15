import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    slotDate: { type: String, required: true },
    slotTime: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: ["PENDING", "PAID", "REFUNDED"],
      default: "PENDING",
    },
    razorpayOrderId: { type: String, default: null },
    razorpayPaymentId: { type: String, default: null },
    tokenNumber: { type: Number, required: true },
    queueStatus: {
      type: String,
      enum: ["WAITING", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"],
      default: "WAITING",
    },
  },
  { timestamps: true }
);

// Prevent double-booking active/completed slots while allowing cancelled or no-show slots to be re-booked
appointmentSchema.index(
  { doctorId: 1, slotDate: 1, slotTime: 1 },
  {
    unique: true,
    partialFilterExpression: {
      queueStatus: { $in: ["WAITING", "IN_PROGRESS", "COMPLETED"] },
    },
  }
);

appointmentSchema.index({ doctorId: 1, slotDate: 1, tokenNumber: 1 });

const Appointment = mongoose.model("Appointment", appointmentSchema);

export default Appointment;
