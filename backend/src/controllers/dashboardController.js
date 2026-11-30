import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/apiResponse.js";
import * as dashboardService from "../services/dashboardService.js";

export const getUserDashboard = asyncHandler(async (req, res) => {
  const result = await dashboardService.getUserDashboard(req.user.id);
  success(res, result, "Dashboard berhasil diambil.");
});

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const result = await dashboardService.getAdminDashboard();
  success(res, result, "Dashboard admin berhasil diambil.");
});

export const getAdminReports = asyncHandler(async (req, res) => {
  const { from, to, groupBy } = req.query;
  const result = await dashboardService.getAdminReports({ from, to, groupBy });
  success(res, result, "Laporan berhasil dibuat.");
});
