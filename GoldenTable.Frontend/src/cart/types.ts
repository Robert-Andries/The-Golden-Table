import type { OrderItem } from "../types/order";

export interface CartContextValue {
  items: OrderItem[];
  /** Total number of units in the cart */
  count: number;
  /** Adds an item, merging it with an existing line for the same dish and size */
  addItem: (item: OrderItem) => void;
  setItems: (items: OrderItem[]) => void;
  clear: () => void;
  /**
   * The idempotency key to place this cart with. It stays the same across tries until the cart is emptied,
   * so a retry after a lost response can't place the order twice.
   */
  orderKey: () => string;
  /** Starts a new checkout attempt: the next orderKey() is a new key. */
  renewOrderKey: () => void;
}
