import type { OrderItem } from "../../../types/order";

export type ModifyItemsPayload = {
  orderId: string;
  items: OrderItem[];
  expectedVersion: number;
};
