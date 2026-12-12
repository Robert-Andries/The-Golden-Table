import { ApplicationError } from "../../../common/ApplicationError";
import { errorMessage, canEditOrder, shortId } from "../../../common/orders";
import type { Address, Order, OrderItem } from "../../../types/order";
import fetchGetMyOrderById from "../getMyOrderById/fetchGetMyOrderById";
import fetchModifyItems from "../modifyItems/fetchModifyItems";
import fetchUpdateAddress from "../updateAddress/fetchUpdateAddress";
import type { CreateOrderPayload } from "./createOrderPayload";
import fetchCreateOrder from "./fetchCreateOrder";
import OrderAlreadyPlacedError from "./orderAlreadyPlacedError";

/**
 * The checkout key already placed an order that can no longer change (preparing, sent, cancelled or rejected), so the cart
 * can't be applied to it. Placing the cart again needs a new key.
 */
export class PlacedOrderClosedError extends ApplicationError {
  constructor(order: Order) {
    super(
      `Your order #${shortId(order.id)} was already placed and is now ${order.status.toLowerCase()}, ` +
        "so your latest changes can't be added to it. Place the order again to send the cart as a new order.",
      422,
    );
    this.name = "PlacedOrderClosedError";
  }
}

/**
 * Places the cart as an order. When the key already placed one (an earlier try went through but its response
 * was lost, and the cart changed since), the cart is applied to that order instead of placing a second one.
 */
export default async function placeOrder(payload: CreateOrderPayload, idempotencyKey: string): Promise<Order> {
  try {
    return await fetchCreateOrder(payload, idempotencyKey);
  } catch (error: unknown) {
    if (!(error instanceof OrderAlreadyPlacedError)) throw error;
    return applyCartToOrder(error.order, payload);
  }
}

async function applyCartToOrder(order: Order, { items, address }: CreateOrderPayload): Promise<Order> {
  if (!canEditOrder(order.status)) throw new PlacedOrderClosedError(order);

  try {
    let version = order.version;
    if (!sameItems(order.items, items)) {
      await fetchModifyItems({ orderId: order.id, items, expectedVersion: version });
      // Every saved change raises the version by exactly one
      version += 1;
    }
    if (!sameAddress(order.address, address)) {
      await fetchUpdateAddress({ orderId: order.id, address, expectedVersion: version });
    }
  } catch (error: unknown) {
    // Nothing is lost: the next try gets the same answer and applies what is still missing
    throw new ApplicationError(
      `Your order #${shortId(order.id)} was already placed, but your latest changes could not be added to it: ` +
        errorMessage(error),
      error instanceof ApplicationError ? error.statusCode : 500,
      error,
    );
  }

  return fetchGetMyOrderById(order.id);
}

function sameItems(placed: OrderItem[], cart: OrderItem[]): boolean {
  const key = (i: OrderItem) => JSON.stringify([i.dishId, i.sizeName, i.quantity]);
  const byKey = (x: string, y: string) => x.localeCompare(y);
  const a = placed.map(key).sort(byKey);
  const b = cart.map(key).sort(byKey);
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function sameAddress(placed: Address, cart: Address): boolean {
  return (
    placed.county === cart.county &&
    placed.city === cart.city &&
    placed.street === cart.street &&
    placed.streetNumber === cart.streetNumber &&
    placed.zipCode === cart.zipCode
  );
}
