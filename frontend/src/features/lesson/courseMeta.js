export function formatEstimatedHours(hours) {
  const value = Number(hours);
  return Number.isFinite(value) && value > 0 ? `${value} jam` : null;
}
