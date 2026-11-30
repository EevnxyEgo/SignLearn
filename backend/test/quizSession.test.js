import assert from "node:assert/strict";
import test from "node:test";

import { QUIZ_SESSION_SIZE } from "../src/constants/quiz.js";
import { selectSessionQuestions } from "../src/services/quizService.js";

const question = (id, { seen = 0, wrong = 0, lastSeenAt = null } = {}) => ({
  id: String(id),
  seenCount: seen,
  wrongCount: wrong,
  lastSeenAt,
});

const ids = (questions) => questions.map((q) => q.id);

test("a first attempt takes the first questions in order", () => {
  const pool = Array.from({ length: 8 }, (_, i) => question(i + 1));
  assert.deepEqual(ids(selectSessionQuestions(pool)), ["1", "2", "3", "4", "5"]);
});

test("a returning learner gets weak, review and unseen questions", () => {
  const pool = [
    question(1, { seen: 2, wrong: 0, lastSeenAt: "2026-01-05" }),
    question(2, { seen: 3, wrong: 3, lastSeenAt: "2026-01-04" }),
    question(3, { seen: 1, wrong: 1, lastSeenAt: "2026-01-03" }),
    question(4, { seen: 2, wrong: 2, lastSeenAt: "2026-01-02" }),
    question(5, { seen: 1, wrong: 0, lastSeenAt: "2026-01-01" }),
    question(6),
    question(7),
  ];

  const selected = ids(selectSessionQuestions(pool));

  assert.deepEqual(selected.slice(0, 3), ["2", "4", "3"]);
  assert.equal(selected[3], "5");
  assert.equal(selected[4], "6");
});

test("shortfalls are filled from the pool without duplicates", () => {
  const pool = [
    question(1, { seen: 1, wrong: 1, lastSeenAt: "2026-01-01" }),
    question(2, { seen: 1, wrong: 0, lastSeenAt: "2026-01-02" }),
    question(3, { seen: 1, wrong: 0, lastSeenAt: "2026-01-03" }),
    question(4, { seen: 1, wrong: 0, lastSeenAt: "2026-01-04" }),
    question(5, { seen: 1, wrong: 0, lastSeenAt: "2026-01-05" }),
    question(6, { seen: 1, wrong: 0, lastSeenAt: "2026-01-06" }),
  ];

  const selected = ids(selectSessionQuestions(pool));

  assert.equal(selected.length, QUIZ_SESSION_SIZE);
  assert.equal(new Set(selected).size, QUIZ_SESSION_SIZE);
});
