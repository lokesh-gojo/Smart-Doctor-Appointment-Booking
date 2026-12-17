import { z } from "zod";
import { SPECIALITIES } from "../models/Doctor.js";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const objectIdSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, "Invalid ID format");

const dateSchema = z
  .string()
  .trim()
  .regex(dateRegex, "Date must be in YYYY-MM-DD format");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128),
  phone: z.string().trim().max(20).optional().default(""),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const firebaseLoginSchema = z.object({
  idToken: z.string().trim().min(10, "Firebase ID token is required"),
});

export const updateUserProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().max(20).optional(),
    gender: z
      .enum(["Male", "Female", "Other", "Not Selected"])
      .optional(),
    dob: z
      .union([z.literal(""), dateSchema])
      .optional(),
    address: z
      .object({
        line1: z.string().trim().max(200).optional(),
        line2: z.string().trim().max(200).optional(),
      })
      .optional(),
    image: z.string().trim().max(500).optional(),
  })
  .strict();

export const bookAppointmentSchema = z.object({
  doctorId: objectIdSchema,
  slotDate: dateSchema,
  slotTime: z.string().trim().min(1, "Slot time is required").max(30),
  reason: z.string().trim().max(300).optional().default(""),
});

export const rescheduleAppointmentSchema = z.object({
  slotDate: dateSchema,
  slotTime: z.string().trim().min(1, "Slot time is required").max(30),
});

export const reviewAppointmentSchema = z.object({
  rating: z.coerce.number().int().min(1, "Minimum rating is 1").max(5, "Maximum rating is 5"),
  reviewText: z.string().trim().max(500).optional().default(""),
});

export const completeAppointmentSchema = z
  .object({
    consultationNotes: z.string().trim().max(2000).optional().default(""),
  })
  .optional()
  .default({});

export const walkInSchema = z.object({
  slotDate: dateSchema,
  walkInName: z.string().trim().min(2, "Patient name is required").max(100),
  walkInPhone: z.string().trim().max(20).optional().default(""),
  reason: z.string().trim().max(300).optional().default(""),
  doctorId: objectIdSchema.optional(),
});

export const createOrderSchema = z.object({
  appointmentId: objectIdSchema,
});

export const verifyPaymentSchema = z.object({
  appointmentId: objectIdSchema,
  razorpay_order_id: z.string().trim().optional(),
  razorpay_payment_id: z.string().trim().optional(),
  razorpay_signature: z.string().trim().optional(),
  mockMode: z.boolean().optional(),
});

export const advanceQueueSchema = z.object({
  slotDate: dateSchema,
  doctorId: objectIdSchema.optional(),
});

export const delayQueueSchema = z.object({
  slotDate: dateSchema,
  delayMinutes: z.coerce
    .number()
    .int("Delay must be a whole number")
    .min(0, "Delay cannot be negative")
    .max(240, "Delay cannot exceed 240 minutes"),
  doctorId: objectIdSchema.optional(),
});

export const doctorProfileUpdateSchema = z
  .object({
    fees: z.coerce.number().min(0, "Fees cannot be negative").optional(),
    avgConsultMins: z.coerce
      .number()
      .int()
      .min(5, "Minimum consult time is 5 minutes")
      .max(60, "Maximum consult time is 60 minutes")
      .optional(),
    available: z.boolean().optional(),
    about: z.string().trim().min(10, "About must be at least 10 characters").optional(),
    address: z
      .object({
        line1: z.string().trim().max(200).optional(),
        line2: z.string().trim().max(200).optional(),
      })
      .optional(),
  })
  .strict();

export const createDoctorSchema = z.object({
  name: z.string().trim().min(2, "Doctor name is required").max(100),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128),
  speciality: z.enum(SPECIALITIES, {
    errorMap: () => ({ message: "Invalid speciality selected" }),
  }),
  degree: z.string().trim().min(2, "Degree is required").max(100),
  experience: z.string().trim().min(1, "Experience is required").max(50),
  about: z.string().trim().min(10, "About must be at least 10 characters").max(2000),
  fees: z.coerce.number().min(0, "Fees cannot be negative"),
  avgConsultMins: z.coerce.number().int().min(5).max(60).optional().default(15),
  image: z.string().trim().optional().default(""),
  address: z
    .object({
      line1: z.string().trim().max(200).optional().default(""),
      line2: z.string().trim().max(200).optional().default(""),
    })
    .optional()
    .default({ line1: "", line2: "" }),
  available: z.boolean().optional().default(true),
});

export const toggleAvailabilitySchema = z
  .object({
    available: z.boolean().optional(),
  })
  .optional()
  .default({});
