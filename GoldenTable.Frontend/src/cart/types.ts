import type { OrderItem } from "../types/order";

export interface CartContextValue {
  items: OrderItem[];
  /** Total number of units in the cart */
  count: number;
  /** Adds an item, merging it with an existing line for the same dish and size */
  addItem: (item: OrderItem) => void;
  setItems: (items: OrderItem[]) => void;
  clear: () => void;
}
