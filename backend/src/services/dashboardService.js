import * as dashboardRepo from "../repositories/dashboardRepository.js";
import * as userRepo from "../repositories/userRepository.js";
import * as progressService from "./progressService.js";
import { ApiError } from "../utils/ApiError.js";

export async function getUserDashboard(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw ApiError.notFound("Pengguna tidak ditemukan.");

  const [progress, continueLearning, recentQuizzes] = await Promise.all([
    progressService.getUserProgress(userId),
    dashboardRepo.continueLearning(userId),
    dashboardRepo.recentQuizzes(userId),
  ]);

  return {
    user: { id: user.id, name: user.name, avatar: user.avatar },
    summary: progress.summary,
    continueLearning,
    recentQuizzes,
    badges: progress.badges,

    practice: null,
  };
}

export async function getAdminDashboard() {
  const [totals, trends] = await Promise.all([
    dashboardRepo.adminTotals(),
    dashboardRepo.adminTrends(),
  ]);

  return { totals, growth: trends.growth, engagement: trends.engagement };
}

export async function getAdminReports({ from, to, groupBy = "day" }) {
  const [series, topCourses] = await Promise.all([
    dashboardRepo.reportSeries(from, to, groupBy),
    dashboardRepo.topCourses(from, to),
  ]);

  return { range: { from, to, groupBy }, series, topCourses };
}
