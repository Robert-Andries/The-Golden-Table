import { newUuid } from "../common/uuid";

/**
 * The idempotency key of the current checkout attempt. Every try at placing the cart sends the same key, so
 * a retry after a lost response finds the order the first try placed instead of placing a second one.
 * Kept in local storage, next to the cart, so a reload or another tab reuses it.
 */
const STORAGE_KEY = "goldentable-order-key";

/** The current checkout key, created on first use. */
export function getOrderKey(): string {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) return stored;

  const key = newUuid();
  localStorage.setItem(STORAGE_KEY, key);
  return key;
}

/** Ends the checkout attempt: the next getOrderKey starts a new one. */
export function forgetOrderKey(): void {
  localStorage.removeItem(STORAGE_KEY);
}
