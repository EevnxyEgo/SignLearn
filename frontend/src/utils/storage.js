// Persistence is best-effort: storage can be missing, full, or blocked
// (private browsing), and none of that should break the UI.

function getStorage() {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readItem(key) {
  try {
    return getStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeItem(key, value) {
  try {
    getStorage()?.setItem(key, String(value));
  } catch {
    // Ignored: see note at the top of this module.
  }
}

export function removeItem(key) {
  try {
    getStorage()?.removeItem(key);
  } catch {
    // Ignored: see note at the top of this module.
  }
}

export function readJson(key) {
  const raw = readItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeJson(key, value) {
  writeItem(key, JSON.stringify(value));
}
