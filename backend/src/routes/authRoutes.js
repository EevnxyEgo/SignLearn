import { Router } from "express";
import * as authController from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  loginLimiter,
  loginEmailLimiter,
  registerLimiter,
  emailVerificationLimiter,
  emailVerificationResendLimiter,
  forgotPasswordLimiter,
  forgotPasswordEmailLimiter,
  refreshLimiter,
} from "../middleware/rateLimit.middleware.js";
import {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
  validateChangePassword,
  validateVerifyEmail,
  validateResendEmailVerification,
} from "../validators/authValidator.js";

const router = Router();

router.post(
  "/register",
  registerLimiter,
  validate(validateRegister),
  authController.register,
);

router.post(
  "/verify-email",
  emailVerificationLimiter,
  validate(validateVerifyEmail),
  authController.verifyEmail,
);

router.post(
  "/verify-email/resend",
  emailVerificationResendLimiter,
  validate(validateResendEmailVerification),
  authController.resendEmailVerification,
);

router.post(
  "/login",
  loginLimiter,
  loginEmailLimiter,
  validate(validateLogin),
  authController.login,
);

router.post("/refresh", refreshLimiter, authController.refresh);

router.post("/logout", authController.logout);

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  forgotPasswordEmailLimiter,
  validate(validateForgotPassword),
  authController.forgotPassword,
);

router.post(
  "/reset-password",
  validate(validateResetPassword),
  authController.resetPassword,
);

router.get("/me", authenticate, authController.me);
router.get("/sessions", authenticate, authController.listSessions);
router.post("/logout-all", authenticate, authController.logoutAll);

router.post(
  "/change-password",
  authenticate,
  validate(validateChangePassword),
  authController.changePassword,
);

export default router;
