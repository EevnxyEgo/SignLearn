import assert from "node:assert/strict";
import test from "node:test";

import { mergeCourseAccess, toUiCourse, toUiUser } from "./appMappers.js";

test("toUiUser defaults the profile type and keeps null users null", () => {
  assert.equal(toUiUser(null), null);
  assert.equal(toUiUser({ name: "Ani" }).profileType, "general");
  assert.equal(toUiUser({ profile: "parent" }).profileType, "parent");
});

test("toUiCourse flattens progress with safe defaults", () => {
  const course = toUiCourse({ id: "1", thumbnail: "https://x/y.png" });
  assert.equal(course.percent, 0);
  assert.equal(course.learningStatus, "not_started");
  assert.equal(course.thumbnail, "https://x/y.png");
  assert.equal(toUiCourse({ id: "1", progress: { percent: 40 } }).percent, 40);
});

test("mergeCourseAccess marks the first unfinished lesson as current", () => {
  const detail = {
    course: { id: "1" },
    lessons: [{ id: "a" }, { id: "b" }, { id: "c" }],
  };
  const access = [
    { id: "a", status: "completed" },
    { id: "b", status: "in_progress", lockMessage: "x" },
  ];

  const merged = mergeCourseAccess(detail, access);

  assert.deepEqual(
    merged.lessons.map((l) => [l.id, l.status, l.rawStatus]),
    [
      ["a", "completed", "completed"],
      ["b", "current", "in_progress"],
      ["c", "available", "not_started"],
    ],
  );
  assert.equal(merged.lessons[1].lockMessage, "x");
  assert.deepEqual(merged.quizzes, []);
});

test("mergeCourseAccess returns null when the course failed to load", () => {
  assert.equal(mergeCourseAccess(null, []), null);
});
