import type { Address, OrderItem } from "../../../types/order";

export type CreateOrderPayload = {
  items: OrderItem[];
  address: Address;
};
