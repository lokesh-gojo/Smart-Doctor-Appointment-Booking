import { Router } from "express";
import {
  listDoctors,
  getDoctorById,
} from "../controllers/doctorPublicController.js";
import {
  getDoctorDashboard,
  getDoctorAppointments,
  completeAppointment,
  getDoctorProfile,
  updateDoctorProfile,
} from "../controllers/doctorPanelController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  completeAppointmentSchema,
  doctorProfileUpdateSchema,
} from "../validators/schemas.js";

const publicDoctorRouter = Router();

publicDoctorRouter.get("/", listDoctors);
publicDoctorRouter.get("/:id", getDoctorById);

export const doctorPanelRouter = Router();

doctorPanelRouter.get("/dashboard", requireAuth("doctor"), getDoctorDashboard);
doctorPanelRouter.get(
  "/appointments",
  requireAuth("doctor"),
  getDoctorAppointments
);
doctorPanelRouter.patch(
  "/appointments/:id/complete",
  requireAuth("doctor"),
  validate(completeAppointmentSchema),
  completeAppointment
);
doctorPanelRouter.get("/profile", requireAuth("doctor"), getDoctorProfile);
doctorPanelRouter.patch(
  "/profile",
  requireAuth("doctor"),
  validate(doctorProfileUpdateSchema),
  updateDoctorProfile
);

export default publicDoctorRouter;
