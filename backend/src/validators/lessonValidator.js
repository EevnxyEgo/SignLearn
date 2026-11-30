import {
  err,
  idOrder,
  isBlank,
  isNumericId,
  optionalBoolean,
  optionalHttpUrl,
  optionalInt,
  optionalText,
  requireAnyField,
  title,
} from "./rules.js";

export const LESSON_FIELDS = [
  "title",
  "description",
  "duration",
  "videoUrl",
  "sortOrder",
  "isLocked",
];
export const LESSON_UPDATE_FIELDS = [...LESSON_FIELDS, "courseId"];

function requiredId(value, field) {
  if (isBlank(value)) return [err(field, `${field} wajib diisi.`)];
  return isNumericId(value) ? [] : [err(field, `${field} harus berupa angka.`)];
}

function lessonFields(body, required) {
  return [
    ...title(body.title, { required, label: "Judul pelajaran" }),
    ...optionalText(body.description, "description", 5000, "Deskripsi"),
    ...optionalText(body.duration, "duration", 30, "Durasi"),
    ...optionalHttpUrl(body.videoUrl, "videoUrl", "URL video"),
    ...optionalInt(body.sortOrder, "sortOrder", { min: 0, max: 9999, label: "Urutan" }),
    ...optionalBoolean(body.isLocked, "isLocked"),
  ];
}

export function validateCreateLesson(body = {}, params = {}) {
  return [...requiredId(params.courseId ?? body.courseId, "courseId"), ...lessonFields(body, true)];
}

export function validateUpdateLesson(body = {}) {
  return [
    ...lessonFields(body, false),
    ...(body.courseId === undefined ? [] : requiredId(body.courseId, "courseId")),
    ...requireAnyField(body, LESSON_UPDATE_FIELDS),
  ];
}

export function validateReorderLessons(body = {}) {
  return idOrder(body.order, "pelajaran");
}
