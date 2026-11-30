import type { Order } from "../../../types/order";
import baseUrl from "../../common/baseUrl";
import apiFetch from "../../common/apiFetch";
import FetchError from "../../common/fetchError";
import type { CreateOrderPayload } from "./createOrderPayload";
import OrderAlreadyPlacedError from "./orderAlreadyPlacedError";

/**
 * Places an order. Sending the same payload again with the same key returns the order the key already placed;
 * a different payload with that key throws OrderAlreadyPlacedError.
 */
export default async function fetchCreateOrder(payload: CreateOrderPayload, idempotencyKey: string): Promise<Order> {
  const url = baseUrl + "/orders/create";

  const response = await apiFetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 422) {
    const placed = await readPlacedOrder(response.clone());
    if (placed) throw new OrderAlreadyPlacedError(placed);
  }

  if (!response.ok) {
    throw await FetchError.createAsync("An error occurred while trying to create the order", response);
  }

  const body = await response.json();
  return body as Order;
}

/** The order a 422 answer reports as already placed, if the body carries one. */
async function readPlacedOrder(response: Response): Promise<Order | null> {
  try {
    const body: unknown = await response.json();
    if (body === null || typeof body !== "object") return null;
    const order = (body as Record<string, unknown>).order;
    return order !== null && typeof order === "object" ? (order as Order) : null;
  } catch {
    return null;
  }
}
