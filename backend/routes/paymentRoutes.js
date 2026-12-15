import { Router } from "express";
import { createOrder, verifyPayment } from "../controllers/paymentController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  createOrderSchema,
  verifyPaymentSchema,
} from "../validators/schemas.js";

const router = Router();

router.post(
  "/create-order",
  requireAuth("patient"),
  validate(createOrderSchema),
  createOrder
);
router.post(
  "/verify",
  requireAuth("patient"),
  validate(verifyPaymentSchema),
  verifyPayment
);

export default router;
