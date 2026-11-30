import type { Address } from "../../../types/order";

export type UpdateAddressPayload = {
  orderId: string;
  address: Address;
  expectedVersion: number;
};
