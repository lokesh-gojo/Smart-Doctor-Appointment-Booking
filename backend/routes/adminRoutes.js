import { Router } from "express";
import {
  getAdminDashboard,
  createDoctor,
  listAllDoctors,
  toggleDoctorAvailability,
  listAllAppointments,
  verifyAppointmentPaymentAdmin,
} from "../controllers/adminController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  createDoctorSchema,
  toggleAvailabilitySchema,
  verifyAppointmentPaymentAdminSchema,
} from "../validators/schemas.js";

const router = Router();

router.use(requireAuth("admin"));

router.get("/dashboard", getAdminDashboard);
router.post("/doctors", validate(createDoctorSchema), createDoctor);
router.get("/doctors", listAllDoctors);
router.patch(
  "/doctors/:id/availability",
  validate(toggleAvailabilitySchema),
  toggleDoctorAvailability
);
router.get("/appointments", listAllAppointments);
router.patch(
  "/appointments/:id/verify-payment",
  validate(verifyAppointmentPaymentAdminSchema),
  verifyAppointmentPaymentAdmin
);

export default router;
