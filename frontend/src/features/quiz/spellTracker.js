export function normalizeTarget(value) {
  if (typeof value !== "string") return "";
  return value.trim().toUpperCase().replace(/\s+/g, " ");
}

function skipSpaces(target, index) {
  let next = index;
  while (next < target.length && target[next] === " ") next += 1;
  return next;
}

export function createSpellState(rawTarget) {
  const target = normalizeTarget(rawTarget);
  const matched = skipSpaces(target, 0);
  return {
    target,
    matched,
    done: target.length === 0 ? false : matched >= target.length,
    outcome: "idle",
    wrongLetter: null,
    attempts: 0,
    mistakes: {},
  };
}

export function advanceSpell(state, rawLetter) {
  if (state.done) return { ...state, outcome: "ignored", wrongLetter: null };

  const letter = typeof rawLetter === "string" ? rawLetter.trim().toUpperCase() : "";
  if (letter.length !== 1 || !/^[A-Z]$/.test(letter)) {
    return { ...state, outcome: "ignored", wrongLetter: null };
  }
  if (!state.target) {
    return { ...state, outcome: "ignored", wrongLetter: null };
  }

  const attempts = state.attempts + 1;

  if (letter !== state.target[state.matched]) {
    const expected = state.target[state.matched];
    return {
      ...state,
      outcome: "wrong",
      wrongLetter: letter,
      attempts,
      mistakes: { ...state.mistakes, [expected]: (state.mistakes[expected] ?? 0) + 1 },
    };
  }

  const matched = skipSpaces(state.target, state.matched + 1);
  const done = matched >= state.target.length;
  return {
    ...state,
    matched,
    done,
    outcome: done ? "complete" : "matched",
    wrongLetter: null,
    attempts,
  };
}

export function expectedLetter(state) {
  return state.done ? null : (state.target[state.matched] ?? null);
}

export function spelledAnswer(state) {
  return state.done ? state.target : "";
}

export function spellMistakes(state) {
  return { ...state.mistakes };
}

export function spellCells(state) {
  return [...state.target].map((char, index) => ({
    char,
    isSpace: char === " ",
    status:
      index < state.matched ? "done" : index === state.matched ? "current" : "pending",
  }));
}
