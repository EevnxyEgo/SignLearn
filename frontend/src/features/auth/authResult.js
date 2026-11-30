export function isAuthFailure(result) {
  return !result || result.success !== true;
}

export function authErrorMessage(result, fallback = "Terjadi kendala. Coba lagi sebentar, ya.") {
  if (!result) return fallback;

  const fieldMessage = Array.isArray(result.errors) && result.errors.length
    ? result.errors[0]?.message
    : null;

  return result.message || fieldMessage || fallback;
}

export function authFieldErrors(result) {
  if (!Array.isArray(result?.errors)) return {};
  const map = {};
  for (const item of result.errors) {
    if (item?.field && item?.message && !map[item.field]) map[item.field] = item.message;
  }
  return map;
}
