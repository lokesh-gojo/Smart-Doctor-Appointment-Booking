import { Router } from "express";
import {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  rescheduleAppointment,
  reviewAppointment,
  uploadAppointmentAttachment,
  getAppointmentAttachmentUrl,
} from "../controllers/appointmentController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  bookAppointmentSchema,
  rescheduleAppointmentSchema,
  reviewAppointmentSchema,
  uploadAttachmentSchema,
} from "../validators/schemas.js";

const router = Router();

router.post(
  "/book",
  requireAuth("patient"),
  validate(bookAppointmentSchema),
  bookAppointment
);
router.get("/my", requireAuth("patient"), getMyAppointments);
router.patch(
  "/:id/cancel",
  requireAuth("patient", "doctor", "admin"),
  cancelAppointment
);
router.patch(
  "/:id/reschedule",
  requireAuth("patient", "doctor", "admin"),
  validate(rescheduleAppointmentSchema),
  rescheduleAppointment
);
router.post(
  "/:id/review",
  requireAuth("patient"),
  validate(reviewAppointmentSchema),
  reviewAppointment
);
router.post(
  "/:id/attachment",
  requireAuth("patient", "doctor", "admin"),
  validate(uploadAttachmentSchema),
  uploadAppointmentAttachment
);
router.get(
  "/:id/attachment",
  requireAuth("patient", "doctor", "admin"),
  getAppointmentAttachmentUrl
);

export default router;
