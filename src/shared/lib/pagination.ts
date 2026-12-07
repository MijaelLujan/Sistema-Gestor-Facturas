export function paginate<T>(rows: T[], requestedPage: string | null, pageSize = 5) {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const parsed = requestedPage && /^[1-9]\d*$/.test(requestedPage) ? Number(requestedPage) : 1;
  const page = Math.min(Number.isSafeInteger(parsed) ? parsed : 1, totalPages);
  const offset = (page - 1) * pageSize;
  return {
    items: rows.slice(offset, offset + pageSize),
    page,
    totalPages,
    total,
    start: total ? offset + 1 : 0,
    end: Math.min(offset + pageSize, total),
  };
}
