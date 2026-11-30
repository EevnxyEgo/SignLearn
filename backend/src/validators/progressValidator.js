const err = (field, message) => ({ field, message });

export const PROGRESS_STATUSES = Object.freeze(["in_progress", "completed"]);

export function validateUpdateProgress(body = {}, params = {}) {
  const errors = [];

  if (!/^\d+$/.test(String(params.lessonId ?? ""))) {
    errors.push(err("lessonId", "lessonId harus berupa angka."));
  }

  if (body.status === undefined) {
    errors.push(err("status", "status wajib diisi."));
  } else if (!PROGRESS_STATUSES.includes(body.status)) {
    errors.push(err("status", `status harus salah satu dari: ${PROGRESS_STATUSES.join(", ")}.`));
  }

  return errors;
}
