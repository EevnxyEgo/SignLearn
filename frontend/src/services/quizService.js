import { request } from "./api";

export async function getQuizzes(courseId, params = {}) {
  return request({ url: `/courses/${courseId}/quizzes`, params });
}

export async function getQuizById(courseId, quizId) {
  return request({ url: `/courses/${courseId}/quizzes/${quizId}` });
}

export async function startQuiz(courseId, quizId) {
  return request({ method: "post", url: `/courses/${courseId}/quizzes/${quizId}/start` });
}

export async function submitQuiz(courseId, quizId, sessionId, answers, durationSeconds) {
  const payload = await request({
    method: "post",
    url: `/courses/${courseId}/quizzes/${quizId}/submit`,
    data: { sessionId, answers, durationSeconds },
  });
  return payload.result;
}

export async function createQuiz(courseId, data) {
  const payload = await request({ method: "post", url: `/courses/${courseId}/quizzes`, data });
  return payload.quiz;
}

export async function updateQuiz(courseId, quizId, data) {
  const payload = await request({
    method: "put",
    url: `/courses/${courseId}/quizzes/${quizId}`,
    data,
  });
  return payload.quiz;
}

export async function deleteQuiz(courseId, quizId) {
  return request({ method: "delete", url: `/courses/${courseId}/quizzes/${quizId}` });
}

export async function getQuestions(courseId, quizId) {
  const payload = await request({ url: `/courses/${courseId}/quizzes/${quizId}/questions` });
  return payload.items;
}

export async function createQuestion(courseId, quizId, data) {
  const payload = await request({
    method: "post",
    url: `/courses/${courseId}/quizzes/${quizId}/questions`,
    data,
  });
  return payload.question;
}

export async function updateQuestion(courseId, quizId, questionId, data) {
  const payload = await request({
    method: "put",
    url: `/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`,
    data,
  });
  return payload.question;
}

export async function deleteQuestion(courseId, quizId, questionId) {
  return request({
    method: "delete",
    url: `/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`,
  });
}

export async function reorderQuestions(courseId, quizId, order) {
  const payload = await request({
    method: "patch",
    url: `/courses/${courseId}/quizzes/${quizId}/questions/reorder`,
    data: { order },
  });
  return payload.items;
}
