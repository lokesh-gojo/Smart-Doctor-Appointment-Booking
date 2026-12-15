import { Router } from "express";
import {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
} from "../controllers/appointmentController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import { bookAppointmentSchema } from "../validators/schemas.js";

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

export default router;
