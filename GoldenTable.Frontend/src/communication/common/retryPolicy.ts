import FetchError from "./fetchError";
import NetworkError from "./networkError";

export const MAX_QUERY_RETRIES = 3;
const MAX_RETRY_DELAY_MS = 30_000;

/** Network failures, timeouts (408), rate limits (429) and 5xx can succeed on a later try. */
export function isTransientError(error: unknown): boolean {
  if (error instanceof NetworkError) return true;
  if (error instanceof FetchError) return error.isTransient;
  // Anything else (bad JSON, a bug in our code, a 4xx) will fail the same way again
  return false;
}

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return isTransientError(error) && failureCount < MAX_QUERY_RETRIES;
}

/** Waits as long as the server asked (Retry-After), otherwise backs off exponentially: 1s, 2s, 4s... */
export function queryRetryDelay(attempt: number, error: unknown): number {
  if (error instanceof FetchError && error.retryAfterMs !== undefined) {
    return Math.min(error.retryAfterMs, MAX_RETRY_DELAY_MS);
  }
  return Math.min(1000 * 2 ** attempt, MAX_RETRY_DELAY_MS);
}
