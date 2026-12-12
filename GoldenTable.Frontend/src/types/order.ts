import type { OrderStatus } from "./orderStatus";

export type OrderItem = {
  dishId: string;
  dishName?: string | null;
  unitPrice?: number | null;
  sizeName: string | null;
  quantity: number;
};

export type Address = {
  county: string;
  city: string;
  street: string;
  streetNumber: string;
  zipCode: string;
};

export type Order = {
  id: string;
  customerId: string;
  status: OrderStatus;
  cancelRequested: boolean;
  totalPriceAmount: number;
  totalPriceCurrency: string;
  items: OrderItem[];
  address: Address;
  createdOnUtc: string;
  modifiedOnUtc: string;
  /** Grows with every change; sent back as expectedVersion so a change made from stale data is rejected. */
  version: number;
};
