const files = import.meta.glob(
  ["../../assets/bisindo/*.webp", "!../../assets/bisindo/contact-sheet.webp"],
  {
    eager: true,
    query: "?url",
    import: "default",
  },
);

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const byLetter = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path.slice(path.lastIndexOf("/") + 1, -".webp".length).toUpperCase(),
    url,
  ]),
);

export function letterImage(char) {
  if (typeof char !== "string" || char.length !== 1) return null;
  return byLetter[char.toUpperCase()] ?? null;
}

export function isAlphabetComplete() {
  return LETTERS.every((letter) => Boolean(byLetter[letter]));
}
