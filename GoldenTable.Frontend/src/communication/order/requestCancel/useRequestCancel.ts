import { useMutation } from "@tanstack/react-query";
import invalidateOrders from "../../common/invalidateOrders";
import fetchRequestCancel from "./fetchRequestCancel";

type Variables = {
  orderId: string;
  expectedVersion: number;
};

export default function useRequestCancel() {
  return useMutation({
    mutationFn: ({ orderId, expectedVersion }: Variables) => fetchRequestCancel(orderId, expectedVersion),
    // Refresh on failure too: an error often means the order changed meanwhile
    onSettled: invalidateOrders,
  });
}
