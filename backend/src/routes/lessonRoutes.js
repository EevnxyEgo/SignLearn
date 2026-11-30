import { Router } from "express";
import * as lessonController from "../controllers/lessonController.js";
import { authenticate, optionalAuthenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/rbac.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  validateCreateLesson,
  validateUpdateLesson,
} from "../validators/lessonValidator.js";

const router = Router();

router.get("/:id", optionalAuthenticate, lessonController.getById);

router.post(
  "/",
  authenticate,
  requireAdmin,
  validate(validateCreateLesson),
  lessonController.create,
);

router.put(
  "/:id",
  authenticate,
  requireAdmin,
  validate(validateUpdateLesson),
  lessonController.update,
);

router.delete("/:id", authenticate, requireAdmin, lessonController.remove);

export default router;
