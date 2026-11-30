import { Router } from "express";
import * as adminController from "../controllers/adminController.js";
import * as aiController from "../controllers/aiController.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/rbac.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  validateActivityQuery,
  validateQuizResultQuery,
} from "../validators/reportValidator.js";

const router = Router();

router.use(authenticate, requireAdmin);

router.get("/stats", adminController.getStats);
router.get(
  "/activities",
  validate(validateActivityQuery),
  adminController.getRecentActivities,
);

router.get(
  "/quiz-results",
  validate(validateQuizResultQuery),
  adminController.getQuizResults,
);

router.post("/ai/subtitles/:lessonId", aiController.generateSubtitles);
router.post("/ai/quiz/:lessonId", aiController.generateQuiz);

export default router;
