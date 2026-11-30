export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function matchLetters(query) {
  const cleaned = String(query ?? "")
    .trim()
    .toUpperCase();
  if (!cleaned) return LETTERS;

  const wanted = new Set(cleaned.split("").filter((char) => /[A-Z]/.test(char)));
  if (!wanted.size) return [];
  return LETTERS.filter((letter) => wanted.has(letter));
}

export function groupByCategory(items = []) {
  const groups = new Map();
  for (const item of items) {
    const category = item?.category?.trim() || "Umum";
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(item);
  }

  return [...groups.entries()]
    .map(([category, entries]) => ({
      category,
      items: entries.slice().sort((a, b) => String(a.word).localeCompare(String(b.word), "id-ID")),
    }))
    .sort((a, b) => a.category.localeCompare(b.category, "id-ID"));
}

export function summarise(words = []) {
  return {
    letters: LETTERS.length,
    words: words.length,
    categories: new Set(words.map((item) => item?.category?.trim() || "Umum")).size,
  };
}
