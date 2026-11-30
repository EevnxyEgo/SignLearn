import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/apiResponse.js";
import * as adminService from "../services/adminService.js";

export const getStats = asyncHandler(async (_req, res) => {
  const result = await adminService.getStats();
  success(res, result, "Statistik berhasil diambil.");
});

export const getRecentActivities = asyncHandler(async (req, res) => {
  const { type, page, limit } = req.query;
  const result = await adminService.getRecentActivities({ type }, { page, limit });
  success(res, result, "Aktivitas terbaru berhasil diambil.");
});

export const getQuizResults = asyncHandler(async (req, res) => {
  const { from, to, courseId, passed, page, limit } = req.query;

  const result = await adminService.getQuizResults(
    { from, to, courseId, passed: passed === undefined ? undefined : passed === "true" },
    { page, limit },
  );
  success(res, result, "Hasil kuis berhasil diambil.");
});
