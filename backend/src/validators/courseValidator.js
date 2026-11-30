import {
  err,
  isBlank,
  listQuery,
  oneOf,
  optionalBoolean,
  optionalHttpUrl,
  optionalInt,
  optionalText,
  rejectReadOnly,
  requireAnyField,
  title,
} from "./rules.js";

export const LEVELS = Object.freeze(["Pemula", "Menengah", "Lanjutan"]);

const SORTABLE = ["sortOrder", "title", "createdAt", "level"];
export const COURSE_FIELDS = [
  "title",
  "titleEn",
  "category",
  "level",
  "description",
  "thumbnail",
  "estimatedHours",
  "sortOrder",
  "isLocked",
];

function level(value, required) {
  if (isBlank(value)) return required ? [err("level", "Level kursus wajib diisi.")] : [];
  return oneOf(value, "level", LEVELS, "Level");
}

function estimatedHours(value) {
  if (value == null) return [];
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours < 0) {
    return [err("estimatedHours", "Estimasi jam harus angka tidak negatif.")];
  }
  if (hours > 999.9) return [err("estimatedHours", "Estimasi jam maksimal 999,9.")];
  return [];
}

function courseFields(body, required) {
  return [
    ...title(body.title, { required, label: "Judul kursus" }),
    ...level(body.level, required),
    ...optionalText(body.titleEn, "titleEn", 190, "Judul (Inggris)"),
    ...optionalText(body.category, "category", 100, "Kategori"),
    ...optionalText(body.description, "description", 5000, "Deskripsi"),
    ...optionalHttpUrl(body.thumbnail, "thumbnail", "URL thumbnail"),
    ...estimatedHours(body.estimatedHours),
    ...optionalInt(body.sortOrder, "sortOrder", { min: 0, max: 9999, label: "Urutan" }),
    ...optionalBoolean(body.isLocked, "isLocked"),
  ];
}

export function validateCreateCourse(body = {}) {
  return courseFields(body, true);
}

export function validateUpdateCourse(body = {}) {
  return [
    ...courseFields(body, false),
    ...requireAnyField(body, COURSE_FIELDS),
    ...rejectReadOnly(
      body,
      "totalLessons",
      "totalLessons dihitung otomatis dan tidak dapat diubah.",
    ),
  ];
}

export function validateCourseQuery(_body, _params, query = {}) {
  return [
    ...oneOf(query.level, "level", LEVELS, "Filter level"),
    ...listQuery(query, { sortable: SORTABLE }),
  ];
}
