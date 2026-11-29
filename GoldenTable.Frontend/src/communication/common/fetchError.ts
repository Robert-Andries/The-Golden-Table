import { ApplicationError } from "../../common/ApplicationError";
import { isTransientStatus, parseRetryAfter } from "./transientStatus";

export default class FetchError extends ApplicationError {
  /** How long the server asked us to wait before trying again (429/503), if it said. */
  public readonly retryAfterMs?: number;

  private constructor(message: string, statusCode: number, retryAfterMs?: number) {
    super(message, statusCode);
    this.name = "FetchError";
    this.retryAfterMs = retryAfterMs;
  }

  public get isTransient(): boolean {
    return isTransientStatus(this.statusCode);
  }

  public static async createAsync(message: string, response: Response): Promise<FetchError> {
    const detail = await readDetail(response);
    const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));

    let finalMessage = `${message}: ${detail}`;
    if (!/[.!?]$/.test(finalMessage)) finalMessage += ".";
    if (response.status === 408) {
      finalMessage += " The server took too long to respond.";
    } else if (response.status === 429) {
      finalMessage += " Too many requests were sent.";
    }
    if (isTransientStatus(response.status)) {
      const seconds = retryAfterMs !== undefined ? Math.max(1, Math.ceil(retryAfterMs / 1000)) : undefined;
      const unit = seconds === 1 ? "second" : "seconds";
      finalMessage +=
        seconds === undefined
          ? " Please try again in a moment."
          : ` Please try again in ${seconds} ${unit}.`;
    }

    return new FetchError(finalMessage, response.status, retryAfterMs);
  }
}

async function readDetail(response: Response): Promise<string> {
  const fallback = response.statusText || `HTTP ${response.status}`;
  try {
    const body: unknown = await response.json();
    if (body !== null && typeof body === "object") {
      const problem = body as Record<string, unknown>;
      if (typeof problem.detail === "string" && problem.detail !== "") return problem.detail;
      if (typeof problem.title === "string" && problem.title !== "") return problem.title;
    }
  } catch {
    // No JSON body (common for 408/429/502): fall back to the status line
  }
  return fallback;
}
