import { err, isNumericId, oneOf } from "./rules.js";

const PROGRESS_STATUSES = Object.freeze(["in_progress", "completed"]);

export function validateUpdateProgress(body = {}, params = {}) {
  const lessonIdErrors = isNumericId(params.lessonId ?? "")
    ? []
    : [err("lessonId", "lessonId harus berupa angka.")];
  const statusErrors =
    body.status === undefined
      ? [err("status", "status wajib diisi.")]
      : oneOf(body.status, "status", PROGRESS_STATUSES);
  return [...lessonIdErrors, ...statusErrors];
}
