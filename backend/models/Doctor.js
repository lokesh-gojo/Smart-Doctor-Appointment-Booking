import mongoose from "mongoose";

export const SPECIALITIES = [
  "General Physician",
  "Gynecologist",
  "Dermatologist",
  "Pediatrician",
  "Neurologist",
  "Gastroenterologist",
];

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    image: { type: String, required: true },
    speciality: {
      type: String,
      required: true,
      enum: SPECIALITIES,
    },
    degree: { type: String, required: true, trim: true },
    experience: { type: String, required: true, trim: true },
    about: { type: String, required: true, trim: true },
    available: { type: Boolean, default: true },
    fees: { type: Number, required: true, min: 0 },
    avgConsultMins: { type: Number, default: 15, min: 5, max: 60 },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    address: {
      line1: { type: String, default: "" },
      line2: { type: String, default: "" },
    },
    slotsBooked: {
      type: Map,
      of: [String],
      default: {},
    },
  },
  { timestamps: true }
);

const Doctor = mongoose.model("Doctor", doctorSchema);

export default Doctor;
