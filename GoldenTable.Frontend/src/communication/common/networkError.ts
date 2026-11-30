import { ApplicationError } from "../../common/ApplicationError";

/** The request never got a response: the server is down or the connection dropped. */
export default class NetworkError extends ApplicationError {
  public readonly isTransient = true;

  constructor(innerException: unknown) {
    super("Could not reach the server. Check your connection and try again.", 0, innerException);
    this.name = "NetworkError";
  }
}
