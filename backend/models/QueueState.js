import mongoose from "mongoose";

const queueStateSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    slotDate: { type: String, required: true },
    currentToken: { type: Number, default: 0 },
    lastTokenIssued: { type: Number, default: 0 },
    delayMinutes: { type: Number, default: 0, min: 0, max: 240 },
  },
  { timestamps: true }
);

queueStateSchema.index({ doctorId: 1, slotDate: 1 }, { unique: true });

const QueueState = mongoose.model("QueueState", queueStateSchema);

export default QueueState;
