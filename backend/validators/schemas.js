import { z } from "zod";
import { SPECIALITIES } from "../models/Doctor.js";

const uuidOrHexRegex =
  /^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[a-fA-F0-9]{24})$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const idSchema = z
  .string()
  .trim()
  .regex(uuidOrHexRegex, "Invalid ID format");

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

export const unifiedLoginSchema = z.object({
  email: z.string().trim().min(2, "Email or Hospital UHID is required").max(150),
  password: z.string().min(1, "Password is required"),
  role: z
    .enum(["patient", "doctor", "admin"])
    .optional()
    .default("patient"),
});

export const exchangeHandoffSchema = z.object({
  handoffCode: z.string().trim().min(10, "Handoff code is required"),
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
    image: z
      .string()
      .trim()
      .max(500)
      .refine(
        (v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v),
        "Image must be a relative path or http(s) URL"
      )
      .optional(),
  })
  .strict();

export const bookAppointmentSchema = z.object({
  doctorId: idSchema,
  slotDate: dateSchema,
  slotTime: z.string().trim().min(1, "Slot time is required").max(30),
  reason: z.string().trim().max(500).optional().default(""),
  consultationType: z
    .enum(["IN_PERSON", "TELEMEDICINE"])
    .optional()
    .default("IN_PERSON"),
  patientUhid: z.string().trim().max(40).optional().default(""),
  contactPhone: z.string().trim().max(25).optional().default(""),
  patientAge: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.coerce.number().int().min(0).max(125).nullable().optional()
  ),
  patientGender: z.string().trim().max(20).optional().default(""),
  patientAddress: z.string().trim().max(300).optional().default(""),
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

export const uploadAttachmentSchema = z.object({
  fileName: z.string().trim().min(1, "File name is required").max(160),
  contentType: z
    .string()
    .trim()
    .refine(
      (v) =>
        [
          "image/jpeg",
          "image/png",
          "image/webp",
          "application/pdf",
          "text/plain",
        ].includes(v),
      "Supported types: JPG, PNG, WebP, PDF, or TXT"
    ),
  contentBase64: z
    .string()
    .trim()
    .min(4, "File content is required")
    .max(4_500_000, "Attachment must be under 3 MB"),
});

export const walkInSchema = z.object({
  slotDate: dateSchema,
  walkInName: z.string().trim().min(2, "Patient name is required").max(100),
  walkInPhone: z.string().trim().max(20).optional().default(""),
  reason: z.string().trim().max(300).optional().default(""),
  priorityLevel: z.enum(["NORMAL", "URGENT"]).optional().default("NORMAL"),
  doctorId: idSchema.optional(),
});

export const checkInSchema = z
  .object({
    checkedIn: z.boolean().optional(),
  })
  .optional()
  .default({});

export const updatePrioritySchema = z.object({
  priorityLevel: z.enum(["NORMAL", "URGENT"]),
});

export const createOrderSchema = z.object({
  appointmentId: idSchema,
});

export const verifyPaymentSchema = z.object({
  appointmentId: idSchema,
  razorpay_order_id: z.string().trim().max(120).optional(),
  razorpay_payment_id: z.string().trim().max(120).optional(),
  razorpay_signature: z.string().trim().max(256).optional(),
  paymentReference: z
    .string()
    .trim()
    .min(6, "Payment ID / UTR reference must be at least 6 characters")
    .max(100, "Payment reference is too long")
    .regex(
      /^[A-Za-z0-9_\-./]+$/,
      "Payment reference may only contain letters, numbers, -, _, ., and /"
    )
    .optional(),
  mockMode: z.boolean().optional(),
});

export const verifyAppointmentPaymentAdminSchema = z.object({
  paymentStatus: z.enum(["PAID", "PENDING"]),
  paymentReference: z
    .string()
    .trim()
    .max(100)
    .regex(
      /^[A-Za-z0-9_\-./]*$/,
      "Payment reference may only contain letters, numbers, -, _, ., and /"
    )
    .optional(),
});

export const advanceQueueSchema = z.object({
  slotDate: dateSchema,
  doctorId: idSchema.optional(),
});

export const delayQueueSchema = z.object({
  slotDate: dateSchema,
  delayMinutes: z.coerce
    .number()
    .int("Delay must be a whole number")
    .min(0, "Delay cannot be negative")
    .max(240, "Delay cannot exceed 240 minutes"),
  doctorId: idSchema.optional(),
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

export const sealAnnouncementsSchema = z.object({
  doctorId: idSchema,
  slotDate: dateSchema,
});

export const createAnnouncementSchema = z.object({
  doctorId: idSchema.optional(),
  slotDate: dateSchema,
  title: z.string().trim().min(2, "Title is required").max(120),
  message: z.string().trim().min(2, "Message is required").max(500),
  level: z.enum(["INFO", "ALERT", "TOKEN_CALL"]).optional().default("INFO"),
});
