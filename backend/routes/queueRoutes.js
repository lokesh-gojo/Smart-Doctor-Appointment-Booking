import { Router } from "express";
import {
  getQueueStatus,
  streamQueueStatus,
  getPublicLobbyDisplay,
  getDoctorQueue,
  addWalkInPatient,
  advanceQueue,
  updateDelay,
  markNoShow,
} from "../controllers/queueController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  advanceQueueSchema,
  delayQueueSchema,
  walkInSchema,
} from "../validators/schemas.js";

const router = Router();

router.get("/display/:doctorId/:date", getPublicLobbyDisplay);
router.get(
  "/status/:appointmentId",
  requireAuth("patient", "doctor", "admin"),
  getQueueStatus
);
router.get(
  "/stream/:appointmentId",
  requireAuth("patient", "doctor", "admin"),
  streamQueueStatus
);
router.get(
  "/doctor/:doctorId/:date",
  requireAuth("doctor", "admin"),
  getDoctorQueue
);
router.post(
  "/walk-in",
  requireAuth("doctor", "admin"),
  validate(walkInSchema),
  addWalkInPatient
);
router.patch(
  "/advance",
  requireAuth("doctor", "admin"),
  validate(advanceQueueSchema),
  advanceQueue
);
router.patch(
  "/delay",
  requireAuth("doctor", "admin"),
  validate(delayQueueSchema),
  updateDelay
);
router.patch(
  "/no-show/:appointmentId",
  requireAuth("doctor", "admin"),
  markNoShow
);

export default router;
