import { Router } from "express";
import * as userController from "../controllers/userController.js";
import * as profileController from "../controllers/profileController.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/rbac.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { uploadSingleImage } from "../middleware/imageUpload.middleware.js";
import { imageUploadLimiter } from "../middleware/rateLimit.middleware.js";
import {
  validateUpdateProfile,
  validateAdminUpdateUser,
  validateUserQuery,
} from "../validators/userValidator.js";

const router = Router();

router.get("/profile", authenticate, profileController.getProfile);
router.put(
  "/profile",
  authenticate,
  validate(validateUpdateProfile),
  profileController.updateProfile,
);
router.post(
  "/profile/avatar",
  authenticate,
  imageUploadLimiter,
  uploadSingleImage,
  profileController.uploadAvatar,
);

router.get(
  "/",
  authenticate,
  requireAdmin,
  validate(validateUserQuery),
  userController.getAllUsers,
);

router.get("/:id", authenticate, requireAdmin, userController.getUserById);

router.put(
  "/:id",
  authenticate,
  requireAdmin,
  validate(validateAdminUpdateUser),
  userController.updateUser,
);

router.delete("/:id", authenticate, requireAdmin, userController.deleteUser);

export default router;
