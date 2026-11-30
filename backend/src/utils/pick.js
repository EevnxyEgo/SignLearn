/** Copies the listed keys that are present (not `undefined`) on `source`. */
export function pickDefined(source, keys) {
  return Object.fromEntries(
    keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]),
  );
}
