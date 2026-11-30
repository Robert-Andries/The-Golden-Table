import { ApplicationError } from "../../../common/ApplicationError";
import type { Order } from "../../../types/order";

/**
 * The checkout key already placed an order, from a cart that has changed since (the earlier try's response was
 * lost). Carries that order so the changes can be applied to it instead of placing a second order.
 */
export default class OrderAlreadyPlacedError extends ApplicationError {
  public readonly order: Order;

  constructor(order: Order) {
    super("This order was already placed, with different items or address.", 422);
    this.name = "OrderAlreadyPlacedError";
    this.order = order;
  }
}
