import { QUIZ_SESSION_SIZE } from "../constants/quiz.js";
import {
  err,
  idOrder,
  isBlank,
  isNumericId,
  oneOf,
  optionalId,
  optionalInt,
  rejectReadOnly,
  requireAnyField,
  title,
} from "./rules.js";

export const QUESTION_TYPES = Object.freeze(["multiple-choice", "camera-spell"]);
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
const MAX_SPELL_TARGET = 40;
const MIN_SPELL_TARGET = 2;
const MAX_QUESTION_LENGTH = 1000;
const MAX_OPTION_LENGTH = 200;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const QUIZ_FIELDS = ["title", "lessonId", "minPassingScore", "durationSeconds"];
export const QUESTION_FIELDS = [
  "question",
  "questionType",
  "options",
  "correctIndex",
  "answerText",
  "sortOrder",
];

export function normalizeSpellTarget(value) {
  if (typeof value !== "string") return "";
  return value.trim().toUpperCase().replace(/\s+/g, " ");
}

export function validateSpellTarget(value, field = "answerText") {
  if (isBlank(value)) return [err(field, "Kata yang harus dieja wajib diisi.")];

  const normalized = normalizeSpellTarget(value);
  if (!/^[A-Z]+( [A-Z]+)*$/.test(normalized)) {
    return [
      err(
        field,
        "Hanya huruf A-Z dan spasi yang dapat diperagakan; angka, tanda baca, dan huruf beraksen tidak dikenali model.",
      ),
    ];
  }
  if (normalized.replace(/ /g, "").length < MIN_SPELL_TARGET) {
    return [err(field, `Kata yang harus dieja minimal ${MIN_SPELL_TARGET} huruf.`)];
  }
  if (normalized.length > MAX_SPELL_TARGET) {
    return [err(field, `Kata yang harus dieja maksimal ${MAX_SPELL_TARGET} karakter.`)];
  }
  return [];
}

function quizFields(body, required) {
  return [
    ...title(body.title, { required, label: "Judul kuis" }),
    ...optionalId(body.lessonId, "lessonId"),
    ...optionalInt(body.minPassingScore, "minPassingScore", { min: 0, max: 100, label: "KKM" }),
    ...optionalInt(body.durationSeconds, "durationSeconds", {
      min: 30,
      max: 7200,
      label: "Durasi",
    }),
  ];
}

export function validateCreateQuiz(body = {}) {
  return quizFields(body, true);
}

export function validateUpdateQuiz(body = {}) {
  return [
    ...quizFields(body, false),
    ...requireAnyField(body, QUIZ_FIELDS),
    ...rejectReadOnly(
      body,
      "totalQuestions",
      "totalQuestions dihitung otomatis dan tidak dapat diubah.",
    ),
  ];
}

function validateOptions(options, correctIndex) {
  if (options === undefined) return [err("options", "Pilihan jawaban wajib diisi.")];
  if (!Array.isArray(options)) return [err("options", "Pilihan jawaban harus berupa array.")];

  const errors = [];
  if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
    errors.push(err("options", `Pilihan jawaban harus ${MIN_OPTIONS}-${MAX_OPTIONS} item.`));
  }
  if (options.some((o) => typeof o !== "string" || o.trim() === "")) {
    errors.push(err("options", "Setiap pilihan jawaban harus teks yang tidak kosong."));
  }
  if (options.some((o) => typeof o === "string" && o.length > MAX_OPTION_LENGTH)) {
    errors.push(err("options", `Setiap pilihan jawaban maksimal ${MAX_OPTION_LENGTH} karakter.`));
  }

  const normalized = options
    .filter((o) => typeof o === "string")
    .map((o) => o.trim().toLowerCase());
  if (new Set(normalized).size !== normalized.length) {
    errors.push(err("options", "Pilihan jawaban tidak boleh ada yang sama."));
  }

  if (correctIndex === undefined) {
    errors.push(err("correctIndex", "correctIndex wajib diisi."));
  } else {
    const index = Number(correctIndex);
    if (!Number.isInteger(index) || index < 0 || index >= options.length) {
      errors.push(err("correctIndex", `correctIndex harus antara 0 dan ${options.length - 1}.`));
    }
  }
  return errors;
}

function questionText(value, required) {
  if (value === undefined && !required) return [];
  if (isBlank(value)) {
    const message = required ? "Pertanyaan wajib diisi." : "Pertanyaan tidak boleh kosong.";
    return [err("question", message)];
  }
  if (String(value).length > MAX_QUESTION_LENGTH) {
    return [err("question", `Pertanyaan maksimal ${MAX_QUESTION_LENGTH} karakter.`)];
  }
  return [];
}

const sortOrder = (value) =>
  optionalInt(value, "sortOrder", { min: 0, max: 9999, label: "Urutan" });

export function validateCreateQuestion(body = {}) {
  const type = body.questionType ?? "multiple-choice";
  const typeErrors = oneOf(type, "questionType", QUESTION_TYPES);

  let answerErrors = [];
  if (typeErrors.length === 0) {
    answerErrors =
      type === "camera-spell"
        ? validateSpellTarget(body.answerText)
        : validateOptions(body.options, body.correctIndex);
  }

  return [
    ...questionText(body.question, true),
    ...typeErrors,
    ...answerErrors,
    ...sortOrder(body.sortOrder),
  ];
}

function optionsUpdate(body) {
  const hasOptions = body.options !== undefined;
  const hasIndex = body.correctIndex !== undefined;
  if (!hasOptions && !hasIndex) return [];
  if (hasOptions && hasIndex) return validateOptions(body.options, body.correctIndex);
  return [
    err(
      hasOptions ? "correctIndex" : "options",
      "options dan correctIndex harus diperbarui bersamaan.",
    ),
  ];
}

export function validateUpdateQuestion(body = {}) {
  const needsSpellTarget = body.questionType === "camera-spell" || body.answerText !== undefined;

  return [
    ...questionText(body.question, false),
    ...oneOf(body.questionType, "questionType", QUESTION_TYPES),
    ...(needsSpellTarget ? validateSpellTarget(body.answerText) : []),
    ...optionsUpdate(body),
    ...sortOrder(body.sortOrder),
    ...requireAnyField(body, QUESTION_FIELDS),
  ];
}

function validateAnswer(answer, index) {
  const at = `answers[${index}]`;
  if (!answer || typeof answer !== "object") {
    return [err(at, "Setiap jawaban harus berupa objek.")];
  }

  const errors = [];
  if (!isNumericId(answer.questionId)) {
    errors.push(err(`${at}.questionId`, "questionId harus berupa angka."));
  }

  const hasIndex = answer.selectedIndex != null;
  const hasText = answer.answerText != null;
  if (!hasIndex && !hasText) {
    errors.push(err(at, "Jawaban harus berisi selectedIndex atau answerText."));
  }
  if (hasIndex) {
    const selected = Number(answer.selectedIndex);
    if (!Number.isInteger(selected) || selected < 0) {
      errors.push(err(`${at}.selectedIndex`, "selectedIndex harus bilangan bulat tidak negatif."));
    }
  }
  if (hasText && typeof answer.answerText !== "string") {
    errors.push(err(`${at}.answerText`, "answerText harus berupa teks."));
  } else if (hasText && answer.answerText.length > MAX_OPTION_LENGTH) {
    errors.push(err(`${at}.answerText`, `answerText maksimal ${MAX_OPTION_LENGTH} karakter.`));
  }

  if (answer.mistakes != null && !isMistakeMap(answer.mistakes)) {
    errors.push(err(`${at}.mistakes`, "mistakes harus berupa peta huruf A-Z ke jumlah kesalahan."));
  }
  return errors;
}

function isMistakeMap(value) {
  return (
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([letter, count]) => /^[A-Z]$/.test(letter) && Number.isInteger(count) && count > 0,
    )
  );
}

export function validateSubmitQuiz(body = {}) {
  const errors = [];
  if (!UUID_V4.test(String(body.sessionId ?? ""))) {
    errors.push(err("sessionId", "sessionId quiz tidak valid."));
  }

  if (!Array.isArray(body.answers)) return [err("answers", "answers harus berupa array.")];
  if (body.answers.length === 0) return [err("answers", "answers tidak boleh kosong.")];
  if (body.answers.length !== QUIZ_SESSION_SIZE) {
    errors.push(err("answers", `Quiz Premium harus berisi tepat ${QUIZ_SESSION_SIZE} jawaban.`));
  }

  body.answers.forEach((answer, index) => errors.push(...validateAnswer(answer, index)));

  const ids = body.answers.map((a) => String(a?.questionId));
  if (new Set(ids).size !== ids.length) {
    errors.push(err("answers", "Terdapat questionId yang dijawab lebih dari sekali."));
  }

  errors.push(
    ...optionalInt(body.durationSeconds, "durationSeconds", { min: 0, max: 7200, label: "Durasi" }),
  );
  return errors;
}

export function validateReorderQuestions(body = {}) {
  return idOrder(body.order, "pertanyaan");
}
