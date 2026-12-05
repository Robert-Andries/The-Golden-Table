import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { OrderItem } from "../types/order";
import { CartContext } from "./CartContext";
import { forgetOrderKey, getOrderKey } from "./orderKey";
import type { CartContextValue } from "./types";

const STORAGE_KEY = "goldentable-cart";

function isOrderItem(value: unknown): value is OrderItem {
  if (value === null || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.dishId === "string" &&
    (item.sizeName === null || typeof item.sizeName === "string") &&
    typeof item.quantity === "number"
  );
}

function loadCart(): OrderItem[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter(isOrderItem) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [items, setItems] = useState<OrderItem[]>(loadCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    // An empty cart ends the checkout attempt: the next cart is a new order
    if (items.length === 0) forgetOrderKey();
  }, [items]);

  const addItem = useCallback((item: OrderItem) => {
    setItems((current) => {
      const existing = current.find(
        (i) => i.dishId === item.dishId && i.sizeName === item.sizeName,
      );
      if (!existing) return [...current, item];
      return current.map((i) =>
        i === existing ? { ...i, quantity: i.quantity + item.quantity } : i,
      );
    });
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      addItem,
      setItems,
      clear: () => setItems([]),
      orderKey: getOrderKey,
      renewOrderKey: forgetOrderKey,
    }),
    [items, addItem],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export default CartProvider;
