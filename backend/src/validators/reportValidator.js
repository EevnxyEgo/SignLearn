import { err, oneOf, optionalId } from "./rules.js";

export const GROUP_BY = Object.freeze(["day", "week", "month"]);

export const ACTIVITY_TYPES = Object.freeze([
  "user_registered",
  "lesson_completed",
  "quiz_passed",
  "course_created",
]);

export const MAX_RANGE_DAYS = 365;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return null;

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString().slice(0, 10) === value ? date : null;
}

export function validateReportQuery(_body, _params, query = {}) {
  const errors = [];

  const from = parseIsoDate(query.from);
  const to = parseIsoDate(query.to);

  if (query.from === undefined) {
    errors.push(err("from", "Parameter from wajib diisi (format YYYY-MM-DD)."));
  } else if (!from) {
    errors.push(err("from", "Parameter from harus tanggal sah berformat YYYY-MM-DD."));
  }

  if (query.to === undefined) {
    errors.push(err("to", "Parameter to wajib diisi (format YYYY-MM-DD)."));
  } else if (!to) {
    errors.push(err("to", "Parameter to harus tanggal sah berformat YYYY-MM-DD."));
  }

  if (from && to) {
    if (from > to) {
      errors.push(err("from", "Tanggal from tidak boleh setelah tanggal to."));
    } else {
      const days = Math.round((to - from) / 86_400_000) + 1;
      if (days > MAX_RANGE_DAYS) {
        errors.push(
          err("to", `Rentang laporan maksimal ${MAX_RANGE_DAYS} hari (diminta ${days} hari).`),
        );
      }
    }
  }

  errors.push(...oneOf(query.groupBy, "groupBy", GROUP_BY));
  return errors;
}

export function validateActivityQuery(_body, _params, query = {}) {
  return oneOf(query.type, "type", ACTIVITY_TYPES);
}

export function validateQuizResultQuery(_body, _params, query = {}) {
  const errors = [];

  const from = query.from === undefined ? null : parseIsoDate(query.from);
  const to = query.to === undefined ? null : parseIsoDate(query.to);

  if (query.from !== undefined && !from) {
    errors.push(err("from", "Parameter from harus tanggal sah berformat YYYY-MM-DD."));
  }
  if (query.to !== undefined && !to) {
    errors.push(err("to", "Parameter to harus tanggal sah berformat YYYY-MM-DD."));
  }
  if (from && to && from > to) {
    errors.push(err("from", "Tanggal from tidak boleh setelah tanggal to."));
  }

  errors.push(...optionalId(query.courseId, "courseId"));
  if (query.passed !== undefined && !["true", "false"].includes(String(query.passed))) {
    errors.push(err("passed", "passed harus 'true' atau 'false'."));
  }

  return errors;
}
