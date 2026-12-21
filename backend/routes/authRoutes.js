import { Router } from "express";
import {
  register,
  login,
  unifiedLogin,
  exchangeHandoff,
  firebaseLogin,
  doctorLogin,
  adminLogin,
  getMe,
  updateMe,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import {
  registerSchema,
  loginSchema,
  unifiedLoginSchema,
  exchangeHandoffSchema,
  firebaseLoginSchema,
  updateUserProfileSchema,
} from "../validators/schemas.js";

const authRouter = Router();

authRouter.post("/register", validate(registerSchema), register);
authRouter.post("/login", validate(loginSchema), login);
authRouter.post("/unified-login", validate(unifiedLoginSchema), unifiedLogin);
authRouter.post(
  "/exchange-handoff",
  validate(exchangeHandoffSchema),
  exchangeHandoff
);
authRouter.post("/firebase-login", validate(firebaseLoginSchema), firebaseLogin);
authRouter.post("/doctor-login", validate(loginSchema), doctorLogin);
authRouter.post("/admin-login", validate(loginSchema), adminLogin);

export const userRouter = Router();

userRouter.get("/me", requireAuth("patient"), getMe);
userRouter.patch(
  "/me",
  requireAuth("patient"),
  validate(updateUserProfileSchema),
  updateMe
);

export default authRouter;
