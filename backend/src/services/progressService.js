import * as progressRepo from "../repositories/progressRepository.js";
import * as lessonRepo from "../repositories/lessonRepository.js";
import * as courseRepo from "../repositories/courseRepository.js";
import * as quizRepo from "../repositories/quizRepository.js";
import { ApiError } from "../utils/ApiError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";

export function computeAccess(info) {
  void info;
  return { accessible: true, reason: null };
}

const LOCK_MESSAGES = {
  PREVIOUS_LESSON_INCOMPLETE: "Selesaikan pelajaran sebelumnya terlebih dahulu.",
  PREVIOUS_QUIZ_NOT_PASSED: "Lulus kuis pada pelajaran sebelumnya terlebih dahulu.",
};

const BADGES = [
  {
    code: "FIRST_LESSON",
    title: "Langkah Pertama",
    description: "Menyelesaikan pelajaran pertama.",
    earned: (s) => s.lessonsCompleted >= 1,
  },
  {
    code: "TEN_LESSONS",
    title: "Rajin Belajar",
    description: "Menyelesaikan 10 pelajaran.",
    earned: (s) => s.lessonsCompleted >= 10,
  },
  {
    code: "FIRST_QUIZ",
    title: "Lulus Pertama",
    description: "Lulus satu kuis.",
    earned: (s) => s.quizzesPassed >= 1,
  },
  {
    code: "PERFECT_SCORE",
    title: "Nilai Sempurna",
    description: "Meraih skor 100 pada sebuah kuis.",
    earned: (s) => s.perfectScores >= 1,
  },
  {
    code: "COURSE_COMPLETE",
    title: "Tuntas Satu Kursus",
    description: "Menyelesaikan seluruh pelajaran dalam satu kursus.",
    earned: (s) => s.coursesCompleted >= 1,
  },
];

function buildBadges(stats) {
  return BADGES.map(({ code, title, description, earned }) => ({
    code,
    title,
    description,
    earned: earned(stats),
  }));
}

export async function getUserProgress(userId) {
  const [summary, courses, streak, badgeStats] = await Promise.all([
    progressRepo.summary(userId),
    progressRepo.byCourse(userId),
    progressRepo.streakDays(userId),
    progressRepo.badgeStats(userId),
  ]);

  const coursesCompleted = courses.filter((c) => c.isCompleted).length;

  return {
    summary: {
      ...summary,
      coursesCompleted,
      overallPercent: summary.totalLessons
        ? Math.round((summary.lessonsCompleted / summary.totalLessons) * 100)
        : 0,
      streakDays: streak,
    },
    courses,
    badges: buildBadges(badgeStats),
  };
}

export async function getCourseAccess(courseId, userId) {
  const course = await courseRepo.findById(courseId);
  if (!course) throw ApiError.notFound("Kursus tidak ditemukan.");

  const rows = await progressRepo.lessonsWithAccess(courseId, userId);

  return rows.map((row) => {
    const { accessible, reason } = computeAccess(row);
    return {
      id: row.id,
      title: row.title,
      sortOrder: row.sortOrder,
      status: row.status,
      isLocked: row.isLocked,
      isAccessible: accessible,
      lockReason: reason,
      lockMessage: reason ? LOCK_MESSAGES[reason] : null,
    };
  });
}

export async function assertLessonAccessible(lessonId, viewer) {
  if (!viewer?.id || viewer.role === "admin") return;

  const info = await progressRepo.accessInfo(lessonId, viewer.id);
  if (!info) throw ApiError.notFound("Pelajaran tidak ditemukan.");

  const { accessible, reason } = computeAccess(info);
  if (!accessible) {
    throw ApiError.forbidden(LOCK_MESSAGES[reason], ERROR_CODES.LESSON_LOCKED);
  }
}

export async function updateLessonProgress(userId, lessonId, status) {
  const lesson = await lessonRepo.findById(lessonId);
  if (!lesson) throw ApiError.notFound("Pelajaran tidak ditemukan.");

  await assertLessonAccessible(lessonId, { id: userId, role: "user" });

  const progress = await progressRepo.upsert(userId, lessonId, status);
  const courses = await progressRepo.byCourse(userId);
  const courseProgress = courses.find((c) => c.courseId === lesson.courseId) ?? {
    courseId: lesson.courseId,
    completedLessons: 0,
    totalLessons: 0,
    percent: 0,
  };

  return {
    progress,
    courseProgress: {
      courseId: courseProgress.courseId,
      completedLessons: courseProgress.completedLessons,
      totalLessons: courseProgress.totalLessons,
      percent: courseProgress.percent,
    },
  };
}

export async function quizHistory(userId) {
  const results = await quizRepo.findResultsForUser(userId);

  const byQuiz = new Map();
  const letterMistakes = new Map();

  for (const result of results) {
    for (const answer of result.answers) {
      for (const [letter, count] of Object.entries(answer?.mistakes ?? {})) {
        letterMistakes.set(letter, (letterMistakes.get(letter) ?? 0) + Number(count || 0));
      }
    }

    const entry = byQuiz.get(result.quizId) ?? {
      quizId: result.quizId,
      quizTitle: result.quizTitle,
      courseId: result.courseId,
      courseTitle: result.courseTitle,
      minPassingScore: result.minPassingScore,
      attempts: [],
    };
    entry.attempts.push({
      id: result.id,
      score: result.score,
      passed: result.passed,
      takenAt: result.takenAt,
    });
    byQuiz.set(result.quizId, entry);
  }

  const quizzes = [...byQuiz.values()].map((entry) => {
    const scores = entry.attempts.map((a) => a.score);
    const best = Math.max(...scores);
    return {
      ...entry,
      attempts: [...entry.attempts].reverse(),
      attemptCount: entry.attempts.length,
      bestScore: best,
      latestScore: scores.at(-1),
      improvement: scores.length > 1 ? scores.at(-1) - scores[0] : 0,
      passed: entry.attempts.some((a) => a.passed),
      lastTakenAt: entry.attempts.at(-1).takenAt,
    };
  });
  quizzes.sort((a, b) => b.lastTakenAt.localeCompare(a.lastTakenAt));

  const bestScores = quizzes.map((q) => q.bestScore);

  return {
    quizzes,
    trend: results.map((r) => ({
      resultId: r.id,
      quizId: r.quizId,
      quizTitle: r.quizTitle,
      courseTitle: r.courseTitle,
      score: r.score,
      passed: r.passed,
      takenAt: r.takenAt,
    })),
    letterMistakes: [...letterMistakes.entries()]
      .map(([letter, count]) => ({ letter, count }))
      .sort((a, b) => b.count - a.count || a.letter.localeCompare(b.letter)),
    summary: {
      totalAttempts: results.length,
      quizzesAttempted: quizzes.length,
      quizzesPassed: quizzes.filter((q) => q.passed).length,
      averageBestScore: bestScores.length
        ? Math.round(bestScores.reduce((a, b) => a + b, 0) / bestScores.length)
        : 0,
    },
  };
}

export async function quizResultDetail(userId, resultId) {
  const detail = await quizRepo.findResultDetail(resultId, userId);
  if (!detail) throw ApiError.notFound("Hasil kuis tidak ditemukan.");
  return detail;
}
