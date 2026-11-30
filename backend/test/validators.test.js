import assert from "node:assert/strict";
import test from "node:test";

import { validateCreateCourse, validateUpdateCourse } from "../src/validators/courseValidator.js";
import { validateCreateLesson, validateReorderLessons } from "../src/validators/lessonValidator.js";
import { idOrder, listQuery, optionalHttpUrl, title } from "../src/validators/rules.js";
import { validateAdminUpdateUser, validateUpdateProfile } from "../src/validators/userValidator.js";

const fieldsOf = (errors) => errors.map((e) => e.field);

test("title enforces presence only when required, then length bounds", () => {
  assert.deepEqual(title("", { required: false, label: "Judul" }), []);
  assert.equal(title(" ", { required: true, label: "Judul" })[0].message, "Judul wajib diisi.");
  assert.equal(
    title("ab", { required: true, label: "Judul" })[0].message,
    "Judul minimal 3 karakter.",
  );
  assert.deepEqual(title("abc", { required: true, label: "Judul" }), []);
});

test("optionalHttpUrl accepts http(s) and rejects other schemes and garbage", () => {
  assert.deepEqual(optionalHttpUrl(undefined, "url", "URL"), []);
  assert.deepEqual(optionalHttpUrl("https://example.com/a.png", "url", "URL"), []);
  assert.equal(optionalHttpUrl("ftp://example.com", "url", "URL").length, 1);
  assert.equal(optionalHttpUrl("not a url", "url", "URL").length, 1);
  assert.equal(optionalHttpUrl(`https://x.com/${"a".repeat(600)}`, "url", "URL").length, 1);
});

test("idOrder requires a non-empty list of unique numeric ids", () => {
  assert.deepEqual(idOrder(["1", 2, "3"], "item"), []);
  assert.equal(idOrder("1,2", "item").length, 1);
  assert.equal(idOrder([], "item").length, 1);
  assert.equal(idOrder(["1", "x"], "item").length, 1);
  assert.equal(idOrder(["1", 1], "item").length, 1);
});

test("listQuery checks sort field, direction and search length", () => {
  const sortable = ["title"];
  assert.deepEqual(listQuery({ sortBy: "title", sortDir: "DESC", q: "ab" }, { sortable }), []);
  assert.deepEqual(fieldsOf(listQuery({ sortBy: "x", sortDir: "up", q: "a" }, { sortable })), [
    "sortBy",
    "sortDir",
    "q",
  ]);
});

test("course creation requires title and level and validates optional fields", () => {
  assert.deepEqual(fieldsOf(validateCreateCourse({})), ["title", "level"]);
  assert.deepEqual(validateCreateCourse({ title: "Abjad", level: "Pemula" }), []);
  assert.deepEqual(
    fieldsOf(
      validateCreateCourse({
        title: "Abjad",
        level: "Ahli",
        thumbnail: "javascript:alert(1)",
        estimatedHours: -1,
        sortOrder: 1.5,
        isLocked: "yes",
      }),
    ),
    ["level", "thumbnail", "estimatedHours", "sortOrder", "isLocked"],
  );
});

test("course update needs at least one field and never accepts totalLessons", () => {
  assert.deepEqual(fieldsOf(validateUpdateCourse({})), ["body"]);
  assert.deepEqual(fieldsOf(validateUpdateCourse({ title: "Abjad", totalLessons: 3 })), [
    "totalLessons",
  ]);
});

test("lesson creation takes the course id from the route", () => {
  assert.deepEqual(validateCreateLesson({ title: "Huruf A" }, { courseId: "7" }), []);
  assert.deepEqual(fieldsOf(validateCreateLesson({ title: "Huruf A" })), ["courseId"]);
  assert.deepEqual(validateReorderLessons({ order: ["2", "1"] }), []);
});

test("profile updates accept preset or https avatars only", () => {
  assert.deepEqual(validateUpdateProfile({ avatar: "avatar-2" }), []);
  assert.deepEqual(validateUpdateProfile({ avatar: "https://cdn.example.com/me.png" }), []);
  assert.deepEqual(fieldsOf(validateUpdateProfile({ avatar: "http://example.com/me.png" })), [
    "avatar",
  ]);
  assert.deepEqual(fieldsOf(validateUpdateProfile({})), ["body"]);
});

test("admins cannot change email or password through the user endpoint", () => {
  assert.deepEqual(fieldsOf(validateAdminUpdateUser({ email: "a@b.co", password: "x" })), [
    "email",
    "password",
  ]);
  assert.deepEqual(validateAdminUpdateUser({ role: "admin" }), []);
});
