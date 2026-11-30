export const MAX_PHRASE_LENGTH = 140;

const SIGNABLE = /^[A-Z]$/;

function flatten(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase();
}

export function spellPhrase(text) {
  const flattened = flatten(text).slice(0, MAX_PHRASE_LENGTH);
  const skipped = [];
  const words = [];

  for (const chunk of flattened.split(/\s+/)) {
    if (!chunk) continue;

    const letters = [];
    for (const char of chunk) {
      if (SIGNABLE.test(char)) letters.push(char);
      else if (!skipped.includes(char)) skipped.push(char);
    }

    if (letters.length) words.push({ text: chunk, letters });
  }

  return {
    words,
    letterCount: words.reduce((sum, word) => sum + word.letters.length, 0),
    skipped,
    isEmpty: words.length === 0,
  };
}

export function toSpellingText(text) {
  return spellPhrase(text)
    .words.map((word) => word.letters.join("-"))
    .join(" ");
}

export function describeSkipped(skipped) {
  if (!skipped?.length) return "";
  const shown = skipped.slice(0, 6).join(" ");
  const rest = skipped.length - 6;
  const tail = rest > 0 ? ` dan ${rest} karakter lain` : "";
  return `BISINDO di sini baru mencakup huruf A-Z, jadi ${shown}${tail} dilewati.`;
}
