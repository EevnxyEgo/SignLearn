import crypto from "node:crypto";

import { QUIZ_SESSION_SIZE, SESSION_MIX } from "../constants/quiz.js";
import * as courseRepo from "../repositories/courseRepository.js";
import * as lessonRepo from "../repositories/lessonRepository.js";
import * as quizRepo from "../repositories/quizRepository.js";
import { ApiError } from "../utils/ApiError.js";
import { meta, paginate } from "../utils/pagination.js";
import { normalizeSpellTarget } from "../validators/quizValidator.js";

async function requireCourse(courseId) {
  const course = await courseRepo.findById(courseId);
  if (!course) throw ApiError.notFound("Kursus tidak ditemukan.");
  return course;
}

async function requireQuizInCourse(courseId, quizId) {
  const quiz = await quizRepo.findById(quizId);
  if (!quiz) throw ApiError.notFound("Kuis tidak ditemukan.");

  if (quiz.courseId !== String(courseId)) {
    throw ApiError.notFound("Kuis tidak ditemukan pada kursus ini.");
  }
  return quiz;
}

export async function listByCourse(courseId, options = {}, viewer = null) {
  await requireCourse(courseId);

  const { page, limit, offset } = paginate(options);
  const total = await quizRepo.countByCourse(courseId);

  const items =
    viewer?.id && viewer.role === "user"
      ? await quizRepo.findByCourseWithAttempts(courseId, viewer.id, { limit, offset })
      : await quizRepo.findByCourse(courseId, { limit, offset });

  return { items, pagination: meta(page, limit, total) };
}

export async function getById(courseId, quizId, viewer = null) {
  const quiz = await requireQuizInCourse(courseId, quizId);

  const isAdmin = viewer?.role === "admin";
  const questions = await quizRepo.findQuestions(quizId, isAdmin);

  const result = { quiz, questions };

  if (viewer?.id && viewer.role === "user") {
    result.attempt = await quizRepo.findBestAttempt(quizId, viewer.id);
  }
  return result;
}

/** Picks a session: weakest questions first, then the stalest review, then something new. */
export function selectSessionQuestions(pool) {
  const chosen = new Map();
  const take = (candidates, count) => {
    for (const question of candidates) {
      if (count <= 0 || chosen.size >= QUIZ_SESSION_SIZE) return;
      if (chosen.has(question.id)) continue;
      chosen.set(question.id, question);
      count--;
    }
  };

  const hasHistory = pool.some((q) => q.seenCount > 0);
  if (hasHistory) {
    const weak = pool.filter((q) => q.wrongCount > 0).sort((a, b) => b.wrongCount - a.wrongCount);
    const review = pool
      .filter((q) => q.seenCount > 0)
      .sort((a, b) => (a.lastSeenAt ?? "").localeCompare(b.lastSeenAt ?? ""));
    const unseen = pool.filter((q) => q.seenCount === 0);

    take(weak, SESSION_MIX.weak);
    take(review, SESSION_MIX.review);
    take(unseen, SESSION_MIX.unseen);
  }
  take(pool, QUIZ_SESSION_SIZE - chosen.size);

  return [...chosen.values()];
}

export async function start(courseId, quizId, userId) {
  const quiz = await requireQuizInCourse(courseId, quizId);
  const pool = await quizRepo.findAdaptiveQuestionPool(quizId, userId);
  if (pool.length < QUIZ_SESSION_SIZE) {
    throw ApiError.conflict(
      `Quiz belum siap. Minimal ${QUIZ_SESSION_SIZE} soal diperlukan; saat ini tersedia ${pool.length}.`,
    );
  }

  const questions = selectSessionQuestions(pool);
  const session = await quizRepo.createQuizSession({
    id: crypto.randomUUID(),
    userId,
    quizId,
    questionIds: questions.map((q) => q.id),
  });
  return { quiz: { ...quiz, totalQuestions: QUIZ_SESSION_SIZE }, questions, session };
}

async function requireLessonInCourse(courseId, lessonId) {
  const lesson = await lessonRepo.findById(lessonId);
  if (!lesson) throw ApiError.notFound("Pelajaran tidak ditemukan.");
  if (lesson.courseId !== String(courseId)) {
    throw ApiError.validation("Pelajaran tidak berada pada kursus ini.", [
      { field: "lessonId", message: "Pelajaran harus berasal dari kursus yang sama." },
    ]);
  }
}

export async function create(courseId, data) {
  await requireCourse(courseId);
  if (data.lessonId) await requireLessonInCourse(courseId, data.lessonId);
  return quizRepo.create(courseId, data);
}

export async function update(courseId, quizId, data) {
  await requireQuizInCourse(courseId, quizId);
  if (data.lessonId) await requireLessonInCourse(courseId, data.lessonId);
  return quizRepo.update(quizId, data);
}

export async function remove(courseId, quizId) {
  await requireQuizInCourse(courseId, quizId);

  if (await quizRepo.hasResults(quizId)) {
    throw ApiError.conflict(
      "Kuis ini sudah dikerjakan sebagian pengguna. Menghapusnya akan menghilangkan seluruh nilai mereka.",
    );
  }

  const deleted = await quizRepo.remove(quizId);
  if (!deleted) throw ApiError.notFound("Kuis tidak ditemukan.");
}

export async function listQuestions(courseId, quizId) {
  await requireQuizInCourse(courseId, quizId);
  return quizRepo.findQuestions(quizId, true);
}

function withNormalizedAnswer(data) {
  if (data.answerText === undefined) return data;
  return { ...data, answerText: normalizeSpellTarget(data.answerText) };
}

export async function createQuestion(courseId, quizId, data) {
  await requireQuizInCourse(courseId, quizId);
  return quizRepo.createQuestion(quizId, withNormalizedAnswer(data));
}

async function requireQuestionInQuiz(quizId, questionId) {
  const question = await quizRepo.findQuestionById(questionId);
  if (!question) throw ApiError.notFound("Pertanyaan tidak ditemukan.");
  if (question.quizId !== String(quizId)) {
    throw ApiError.notFound("Pertanyaan tidak ditemukan pada kuis ini.");
  }
  return question;
}

export async function updateQuestion(courseId, quizId, questionId, data) {
  await requireQuizInCourse(courseId, quizId);
  await requireQuestionInQuiz(quizId, questionId);
  return quizRepo.updateQuestion(questionId, withNormalizedAnswer(data));
}

export async function removeQuestion(courseId, quizId, questionId) {
  await requireQuizInCourse(courseId, quizId);
  await requireQuestionInQuiz(quizId, questionId);

  const deleted = await quizRepo.removeQuestion(questionId);
  if (!deleted) throw ApiError.notFound("Pertanyaan tidak ditemukan.");
}

export async function reorderQuestions(courseId, quizId, orderedIds) {
  await requireQuizInCourse(courseId, quizId);

  try {
    return await quizRepo.reorderQuestions(quizId, orderedIds);
  } catch (err) {
    if (err.code === "INCOMPLETE_ORDER") {
      throw ApiError.validation("Daftar urutan harus memuat seluruh pertanyaan pada kuis ini.", [
        { field: "order", message: "Jumlah atau isi id tidak cocok dengan pertanyaan kuis ini." },
      ]);
    }
    throw err;
  }
}

async function requireActiveSession(sessionId, userId, quizId) {
  const session = await quizRepo.findQuizSession(sessionId, userId, quizId);
  const expired = !session || new Date(session.expiresAt) <= new Date();
  if (expired || session.status !== "active") {
    throw ApiError.conflict("Sesi quiz sudah tidak berlaku. Mulai quiz kembali.");
  }
  return session;
}

function assertAnswersMatchKey(answerKey, submitted) {
  const missing = answerKey.filter((k) => !submitted.has(k.id));
  if (missing.length > 0) {
    throw ApiError.validation(`Masih ada ${missing.length} pertanyaan yang belum dijawab.`, [
      { field: "answers", message: `Seluruh ${answerKey.length} pertanyaan wajib dijawab.` },
    ]);
  }

  const validIds = new Set(answerKey.map((k) => k.id));
  const stray = [...submitted.keys()].filter((id) => !validIds.has(id));
  if (stray.length > 0) {
    throw ApiError.validation("Terdapat jawaban untuk pertanyaan yang tidak ada pada kuis ini.", [
      { field: "answers", message: `questionId tidak dikenali: ${stray.join(", ")}` },
    ]);
  }
}

function gradeAnswer(key, answer) {
  if (key.questionType === "camera-spell") {
    const answerText = normalizeSpellTarget(answer?.answerText ?? "");
    return {
      questionId: key.id,
      questionType: key.questionType,
      answerText,
      mistakes: answer?.mistakes ?? null,
      isCorrect: answerText.length > 0 && answerText === normalizeSpellTarget(key.answerText ?? ""),
    };
  }

  const selectedIndex = Number(answer?.selectedIndex);
  const inRange = selectedIndex >= 0 && selectedIndex < key.optionCount;
  return {
    questionId: key.id,
    questionType: key.questionType,
    selectedIndex,
    correctIndex: key.correctIndex,
    isCorrect: inRange && selectedIndex === key.correctIndex,
  };
}

function toStoredAnswer(graded) {
  const { questionId, questionType, isCorrect } = graded;
  if (questionType === "camera-spell") {
    const { answerText, mistakes } = graded;
    return { questionId, questionType, answerText, mistakes, isCorrect };
  }
  return { questionId, questionType, selectedIndex: graded.selectedIndex, isCorrect };
}

async function saveResult(result) {
  try {
    return await quizRepo.saveSessionResult(result);
  } catch (error) {
    if (error.code === "QUIZ_SESSION_INVALID") {
      throw ApiError.conflict("Sesi quiz sudah dikirim atau kedaluwarsa.");
    }
    throw error;
  }
}

export async function submit(courseId, quizId, userId, { sessionId, answers, durationSeconds }) {
  const quiz = await requireQuizInCourse(courseId, quizId);
  const session = await requireActiveSession(sessionId, userId, quizId);

  const answerKey = await quizRepo.findAnswerKeyByIds(quizId, session.questionIds);
  if (answerKey.length === 0) {
    throw ApiError.conflict("Kuis ini belum memiliki pertanyaan.");
  }

  const submitted = new Map(answers.map((a) => [String(a.questionId), a]));
  assertAnswersMatchKey(answerKey, submitted);

  const review = answerKey.map((key) => gradeAnswer(key, submitted.get(key.id)));
  const correctCount = review.filter((r) => r.isCorrect).length;
  const score = Math.round((correctCount / answerKey.length) * 100);
  const passed = score >= quiz.minPassingScore;

  const saved = await saveResult({
    sessionId,
    userId,
    quizId,
    score,
    passed,
    answers: review.map(toStoredAnswer),
  });

  return {
    id: saved.id,
    quizId: saved.quizId,
    quizTitle: quiz.title,
    score,
    passed,
    correctCount,
    totalQuestions: answerKey.length,
    minPassingScore: quiz.minPassingScore,
    durationSeconds: durationSeconds ?? null,
    takenAt: saved.takenAt,
    review,
  };
}
