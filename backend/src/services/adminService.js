import * as adminRepo from "../repositories/adminRepository.js";
import * as dashboardRepo from "../repositories/dashboardRepository.js";
import { paginate, meta } from "../utils/pagination.js";

export async function getStats() {
  const totals = await dashboardRepo.adminTotals();
  return { totals };
}

export async function getRecentActivities(filters = {}, options = {}) {
  const { page, limit, offset } = paginate(options);

  const total = await adminRepo.countActivities(filters);
  const items = await adminRepo.findActivities(filters, { limit, offset });

  return { items, pagination: meta(page, limit, total) };
}

export async function getQuizResults(filters = {}, options = {}) {
  const { page, limit, offset } = paginate(options);

  const [total, items, summary] = await Promise.all([
    adminRepo.countQuizResults(filters),
    adminRepo.findQuizResults(filters, { limit, offset }),
    adminRepo.quizResultSummary(filters),
  ]);

  return { items, summary, pagination: meta(page, limit, total) };
}
