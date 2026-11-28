import { useMutation } from "@tanstack/react-query";
import type { OrderStatus } from "../../../types/orderStatus";
import invalidateOrders from "../../common/invalidateOrders";
import fetchChangeStatus from "./fetchChangeStatus";

type variables = {
  orderId: string;
  status: OrderStatus;
  expectedVersion: number;
};

export default function useChangeStatus() {
  return useMutation({
    mutationFn: ({ orderId, status, expectedVersion }: variables) =>
      fetchChangeStatus(orderId, status, expectedVersion),
    // Refresh on failure too: an error often means the order changed meanwhile
    onSettled: invalidateOrders,
  });
}
