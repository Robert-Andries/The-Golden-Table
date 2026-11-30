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

function newUuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  // randomUUID only exists on HTTPS and localhost; getRandomValues works everywhere
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
