export const MAX_LIMIT = 100;
export const DEFAULT_LIMIT = 20;

export function paginate({ page = 1, limit = DEFAULT_LIMIT } = {}) {
  const p = Math.max(1, Math.floor(Number(page)) || 1);
  const l = Math.min(MAX_LIMIT, Math.max(1, Math.floor(Number(limit)) || DEFAULT_LIMIT));
  return { page: p, limit: l, offset: (p - 1) * l };
}

export function meta(page, limit, total) {
  const totalPages = Math.ceil(total / limit) || 0;
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}
