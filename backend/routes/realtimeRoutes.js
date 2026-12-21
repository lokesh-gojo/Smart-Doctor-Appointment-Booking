import { Router } from "express";
import {
  postDoctorAnnouncement,
  sealDoctorAnnouncements,
  sealMyNotifications,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../controllers/realtimeController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  createAnnouncementSchema,
  sealAnnouncementsSchema,
} from "../validators/schemas.js";

const router = Router();

router.post(
  "/announcements/live",
  requireAuth("patient", "doctor", "admin"),
  validate(sealAnnouncementsSchema),
  sealDoctorAnnouncements
);

router.post(
  "/announcements",
  requireAuth("doctor", "admin"),
  validate(createAnnouncementSchema),
  postDoctorAnnouncement
);

router.post(
  "/notifications/live",
  requireAuth("patient"),
  sealMyNotifications
);

router.get(
  "/notifications",
  requireAuth("patient"),
  getMyNotifications
);

router.patch(
  "/notifications/read-all",
  requireAuth("patient"),
  markAllNotificationsRead
);

router.patch(
  "/notifications/:id/read",
  requireAuth("patient"),
  markNotificationRead
);

export default router;
