/**
 * List safety bounds & search helpers aligned with bio-lite DESIGN.md §5.
 */
export const LIST_PAGE_SIZE = 20;
export const MAX_LIST_LIMIT = 100;
export const MAX_SEARCH_LEN = 100;

export function sanitizeSearch(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().slice(0, MAX_SEARCH_LEN);
}

/** Escapes %, _, and \ before passing to Postgres ILIKE ... ESCAPE '\' */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function clampPageSize(raw: number | null | undefined): number {
  if (!raw || !Number.isFinite(raw) || raw < 1) return LIST_PAGE_SIZE;
  return Math.min(MAX_LIST_LIMIT, Math.floor(raw));
}

export function allowListValue<T extends string>(
  raw: string | null | undefined,
  allowed: readonly T[],
  fallback: T
): T {
  if (!raw) return fallback;
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

/** Uses pageSize + 1 lookahead convention to detect hasNext without COUNT(*) */
export function paginateSlice<T>(
  items: T[],
  page: number,
  pageSize: number = LIST_PAGE_SIZE
): { rows: T[]; page: number; hasNext: boolean; hasPrev: boolean } {
  const safeSize = clampPageSize(pageSize);
  const safePage = Math.max(1, Math.floor(page || 1));
  const offset = (safePage - 1) * safeSize;
  const windowRows = items.slice(offset, offset + safeSize + 1);
  return {
    rows: windowRows.slice(0, safeSize),
    page: safePage,
    hasNext: windowRows.length > safeSize,
    hasPrev: safePage > 1,
  };
}
