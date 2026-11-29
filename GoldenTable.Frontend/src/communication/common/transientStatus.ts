/**
 * Statuses worth trying again: the request timed out (408), was rate limited (429)
 * or hit a server-side problem (5xx). Any other 4xx means the request itself is wrong
 * (validation, not found, forbidden, conflict) and repeating it gives the same answer.
 */
export function isTransientStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/** Reads a Retry-After header, given either in seconds or as an HTTP date. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;

  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);

  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - Date.now());
}
