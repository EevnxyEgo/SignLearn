import { Router } from "express";
import * as dashboardController from "../controllers/dashboardController.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/rbac.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { validateReportQuery } from "../validators/reportValidator.js";

const router = Router();

router.get("/me", authenticate, dashboardController.getUserDashboard);

router.get(
  "/admin",
  authenticate,
  requireAdmin,
  dashboardController.getAdminDashboard,
);

router.get(
  "/admin/reports",
  authenticate,
  requireAdmin,
  validate(validateReportQuery),
  dashboardController.getAdminReports,
);

export default router;
