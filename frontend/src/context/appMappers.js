import { getCourseThumbnail } from "../utils/courseThumbnail.js";

export function toUiUser(user) {
  if (!user) return null;
  return { ...user, profileType: user.profile ?? "general" };
}

export function toUiCourse(course) {
  const progress = course.progress ?? {};
  return {
    ...course,
    thumbnail: getCourseThumbnail(course),
    completedLessons: progress.completedLessons ?? 0,
    startedLessons: progress.startedLessons ?? 0,
    percent: progress.percent ?? 0,
    learningStatus: progress.status ?? "not_started",
    lastAccessedAt: progress.lastAccessedAt ?? null,
  };
}

/**
 * Combines a course detail with the learner's lesson access. The first
 * unfinished lesson becomes "current"; later unfinished ones are "available".
 */
export function mergeCourseAccess(detail, access) {
  if (!detail) return null;

  const accessById = new Map((access ?? []).map((entry) => [entry.id, entry]));
  let currentAssigned = false;

  const lessons = (detail.lessons ?? []).map((lesson) => {
    const entry = accessById.get(lesson.id);
    const rawStatus = entry?.status ?? lesson.status ?? "not_started";

    let status = rawStatus;
    if (rawStatus !== "completed") {
      status = currentAssigned ? "available" : "current";
      currentAssigned = true;
    }

    return {
      ...lesson,
      status,
      rawStatus,
      isAccessible: true,
      lockReason: entry?.lockReason ?? null,
      lockMessage: entry?.lockMessage ?? null,
    };
  });

  return { ...toUiCourse(detail.course), lessons, quizzes: detail.quizzes ?? [] };
}
