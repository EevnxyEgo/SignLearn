import { request } from "./api";

export async function getAdminDashboard() {
  return request({ url: "/dashboard/admin" });
}

export async function getAdminReports({ from, to, groupBy = "day" }) {
  return request({ url: "/dashboard/admin/reports", params: { from, to, groupBy } });
}

export async function getStats() {
  const payload = await request({ url: "/admin/stats" });
  return payload.totals;
}

export async function getActivities(params = {}) {
  return request({ url: "/admin/activities", params });
}

export async function getQuizResults(params = {}) {
  return request({ url: "/admin/quiz-results", params });
}
