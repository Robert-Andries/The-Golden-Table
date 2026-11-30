import { getValidToken } from "../../auth/keycloak";
import NetworkError from "./networkError";

/**
 * Enhanced fetch wrapper that automatically attaches the Keycloak Bearer token
 * and refreshes it proactively if close to expiry.
 * A request that gets no response at all is reported as a NetworkError.
 */
export async function apiFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const headers = new Headers(init?.headers);

  const token = await getValidToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    return await fetch(input, {
      ...init,
      headers,
    });
  } catch (error: unknown) {
    // A cancelled request (query unmounted or refetched) is not a failure to report
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new NetworkError(error);
  }
}

export default apiFetch;
