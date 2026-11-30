import { request } from "./api";

export async function getUserProgress() {
  return request({ url: "/progress" });
}

export async function getCourseAccess(courseId) {
  const payload = await request({ url: `/progress/courses/${courseId}` });
  return payload.items;
}

export async function updateLessonProgress(lessonId, status = "completed") {
  return request({
    method: "put",
    url: `/progress/lessons/${lessonId}`,
    data: { status },
  });
}

export async function getDashboard() {
  return request({ url: "/dashboard/me" });
}

export async function getQuizHistory() {
  return request({ url: "/progress/quiz-history" });
}

export async function getQuizResultDetail(resultId) {
  const payload = await request({ url: `/progress/quiz-results/${resultId}` });
  return payload.result;
}
