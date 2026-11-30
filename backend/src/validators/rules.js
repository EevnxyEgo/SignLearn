// Small building blocks shared by every request validator.
// Each rule returns an array of `{ field, message }` errors (empty when valid).

export const err = (field, message) => ({ field, message });

export const isBlank = (value) => value == null || String(value).trim() === "";

export const isNumericId = (value) => /^\d+$/.test(String(value));

export function title(value, { required, label, field = "title", min = 3, max = 190 }) {
  if (isBlank(value)) return required ? [err(field, `${label} wajib diisi.`)] : [];
  const length = String(value).trim().length;
  if (length < min) return [err(field, `${label} minimal ${min} karakter.`)];
  if (length > max) return [err(field, `${label} maksimal ${max} karakter.`)];
  return [];
}

export function optionalText(value, field, max, label) {
  if (value == null) return [];
  if (typeof value !== "string") return [err(field, `${label} harus berupa teks.`)];
  if (value.length > max) return [err(field, `${label} maksimal ${max} karakter.`)];
  return [];
}

export function optionalInt(value, field, { min, max, label }) {
  if (value == null) return [];
  const n = Number(value);
  if (!Number.isInteger(n)) return [err(field, `${label} harus bilangan bulat.`)];
  if (n < min || n > max) return [err(field, `${label} harus antara ${min} dan ${max}.`)];
  return [];
}

export function optionalBoolean(value, field, label = field) {
  if (value == null || typeof value === "boolean") return [];
  return [err(field, `${label} harus bernilai true atau false.`)];
}

export function optionalId(value, field) {
  if (value == null || isNumericId(value)) return [];
  return [err(field, `${field} harus berupa angka.`)];
}

export function oneOf(value, field, allowed, label = field) {
  if (value === undefined || allowed.includes(value)) return [];
  return [err(field, `${label} harus salah satu dari: ${allowed.join(", ")}.`)];
}

export function parseHttpUrl(value, protocols = ["http:", "https:"]) {
  try {
    const url = new URL(String(value));
    return protocols.includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

export function optionalHttpUrl(value, field, label, max = 500) {
  if (value == null || value === "") return [];
  if (typeof value !== "string") return [err(field, `${label} harus berupa teks.`)];
  if (value.length > max) return [err(field, `${label} maksimal ${max} karakter.`)];
  if (!parseHttpUrl(value)) {
    return [err(field, `${label} harus berupa URL valid yang diawali http:// atau https://.`)];
  }
  return [];
}

export function requireAnyField(body, fields) {
  if (fields.some((key) => body[key] !== undefined)) return [];
  return [err("body", "Tidak ada field yang dapat diperbarui.")];
}

export function rejectReadOnly(body, field, message) {
  return body[field] === undefined ? [] : [err(field, message)];
}

export function idOrder(order, noun) {
  if (!Array.isArray(order)) return [err("order", `order harus berupa array berisi id ${noun}.`)];
  if (order.length === 0) return [err("order", "order tidak boleh kosong.")];
  if (!order.every(isNumericId)) return [err("order", "Seluruh id pada order harus berupa angka.")];
  if (new Set(order.map(String)).size !== order.length) {
    return [err("order", "Terdapat id yang duplikat pada order.")];
  }
  return [];
}

export function listQuery(query, { sortable }) {
  const errors = [];
  if (query.sortBy !== undefined && !sortable.includes(query.sortBy)) {
    errors.push(err("sortBy", `sortBy harus salah satu dari: ${sortable.join(", ")}.`));
  }
  if (
    query.sortDir !== undefined &&
    !["asc", "desc"].includes(String(query.sortDir).toLowerCase())
  ) {
    errors.push(err("sortDir", "sortDir harus 'asc' atau 'desc'."));
  }
  if (query.q !== undefined && String(query.q).trim().length === 1) {
    errors.push(err("q", "Kata kunci pencarian minimal 2 karakter."));
  }
  return errors;
}
