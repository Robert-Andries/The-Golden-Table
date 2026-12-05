import { useMutation } from "@tanstack/react-query";
import invalidateOrders from "../../common/invalidateOrders";
import type { CreateOrderPayload } from "./createOrderPayload";
import placeOrder from "./placeOrder";

type Variables = CreateOrderPayload & {
  /** The cart's checkout key: the same on every try, so a retry can't place the order twice. */
  idempotencyKey: string;
};

export default function useCreateOrder() {
  return useMutation({
    mutationFn: ({ idempotencyKey, ...payload }: Variables) => placeOrder(payload, idempotencyKey),
    // Refresh on failure too: an error often means the order changed meanwhile
    onSettled: invalidateOrders,
  });
}
