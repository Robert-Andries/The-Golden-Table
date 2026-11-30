import { vi } from "vitest";

export type MockResponse = {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  /** Waits this long before answering, to observe loading and pending states. */
  delayMs?: number;
  /** Fails the request without any answer, like a dropped connection. */
  networkError?: boolean;
};

/** "METHOD /path" -> response, or a function of the request for dynamic answers. */
export type Routes = Record<string, MockResponse | ((request: RecordedRequest) => MockResponse)>;

export type RecordedRequest = {
  method: string;
  path: string;
  body: unknown;
  headers: Headers;
};

/**
 * Replaces fetch with a fake API. The real communication layer (apiFetch, fetchError,
 * the retry policy) runs unchanged; only the network is fake. A request with no route
 * answers 501 so a missing mock shows up as a visible error instead of hanging.
 */
export function mockApi(routes: Routes) {
  const requests: RecordedRequest[] = [];

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const request: RecordedRequest = { method, path: url.pathname, body, headers: new Headers(init?.headers) };
    requests.push(request);

    const route = routes[`${method} ${url.pathname}`];
    const response =
      route === undefined
        ? { status: 501, body: { detail: `No mock for ${method} ${url.pathname}` } }
        : typeof route === "function"
          ? route(request)
          : route;

    if (response.delayMs) await new Promise((resolve) => setTimeout(resolve, response.delayMs));
    if (response.networkError) throw new TypeError("Failed to fetch");

    const status = response.status ?? 200;
    const text = response.body === undefined ? "" : JSON.stringify(response.body);
    return new Response(status === 204 ? null : text, {
      status,
      headers: { "Content-Type": "application/json", ...response.headers },
    });
  });

  vi.stubGlobal("fetch", fetchMock);

  return {
    requests,
    /** Requests sent to a path, optionally filtered by method. */
    calls(path: string, method?: string) {
      return requests.filter((r) => r.path === path && (method === undefined || r.method === method));
    },
  };
}
