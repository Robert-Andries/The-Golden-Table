import type { Dish, Size } from "../types/dish";
import type { Address, OrderItem } from "../types/order";
import { OrderStatus } from "../types/orderStatus";

/** Mirrors Order.AllowedTransitions in the backend domain. */
export const allowedStatusTransitions: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.Placed]: [OrderStatus.Confirmed, OrderStatus.Rejected, OrderStatus.Cancelled],
  [OrderStatus.Confirmed]: [OrderStatus.Preparing, OrderStatus.Cancelled],
  [OrderStatus.Preparing]: [OrderStatus.Sent, OrderStatus.Cancelled],
  [OrderStatus.Sent]: [],
  [OrderStatus.Rejected]: [],
  [OrderStatus.Cancelled]: [],
};

/** Statuses in the order an order moves through them, final ones last. */
export const allOrderStatuses: OrderStatus[] = [
  OrderStatus.Placed,
  OrderStatus.Confirmed,
  OrderStatus.Preparing,
  OrderStatus.Sent,
  OrderStatus.Rejected,
  OrderStatus.Cancelled,
];

export function canEditOrder(status: OrderStatus): boolean {
  return status === OrderStatus.Placed || status === OrderStatus.Confirmed;
}

export function isOrderFinished(status: OrderStatus): boolean {
  return (
    status === OrderStatus.Sent ||
    status === OrderStatus.Cancelled ||
    status === OrderStatus.Rejected
  );
}

export function formatMoney(amount: number, currency: string): string {
  return `${amount.toFixed(2)} ${currency}`;
}

export function formatSizeOption(size: Size): string {
  const adjustment = size.priceAdded >= 0 ? `+${size.priceAdded}` : String(size.priceAdded);
  return `${size.name} (${adjustment})`;
}

export function formatDate(isoDate: string): string {
  // The backend sends UTC dates without a zone suffix
  const normalized = /(?:[zZ]|[+-]\d\d:\d\d)$/.test(isoDate) ? isoDate : `${isoDate}Z`;
  return new Date(normalized).toLocaleString();
}

export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

/** Price of one unit of a dish in the given size, the way the backend computes it. */
export function unitPrice(dish: Dish, sizeName: string | null): number {
  const size = sizeName === null ? undefined : dish.sizes.find((s) => s.name === sizeName);
  return dish.basePriceAmount + (size?.priceAdded ?? 0);
}

export type EstimatedTotal = {
  amount: number;
  currency: string;
};

/**
 * Estimates the total of a list of items. Returns null when a dish is unknown
 * or the dishes are priced in different currencies (the backend rejects those).
 */
export function estimateTotal(items: OrderItem[], dishes: Dish[]): EstimatedTotal | null {
  let amount = 0;
  let currency: string | null = null;

  for (const item of items) {
    const itemDish = dishes.find((d) => d.id === item.dishId);
    if (!itemDish) return null;
    if (currency !== null && currency !== itemDish.basePriceCurrency) return null;
    currency = itemDish.basePriceCurrency;
    amount += unitPrice(itemDish, item.sizeName) * item.quantity;
  }

  return currency === null ? null : { amount, currency };
}

export function describeItem(item: OrderItem, dishes: Dish[]): string {
  const itemDish = dishes.find((d) => d.id === item.dishId);
  const name = item.dishName ?? itemDish?.name ?? "Unknown dish";
  return item.sizeName ? `${name} (${item.sizeName})` : name;
}

export function validateItems(items: OrderItem[]): string[] {
  const errors: string[] = [];
  if (items.length === 0) errors.push("Add at least one dish.");
  if (items.some((i) => !Number.isInteger(i.quantity) || i.quantity <= 0)) {
    errors.push("Every quantity should be a whole number greater than 0.");
  }
  return errors;
}

export const addressFieldNames = {
  county: "County",
  city: "City",
  street: "Street",
  streetNumber: "Street number",
  zipCode: "Zip code",
} as const satisfies Record<keyof Address, string>;

export function readAddress(formData: FormData): Address {
  const read = (name: string) => ((formData.get(name) as string | null) ?? "").trim();
  return {
    county: read(addressFieldNames.county),
    city: read(addressFieldNames.city),
    street: read(addressFieldNames.street),
    streetNumber: read(addressFieldNames.streetNumber),
    zipCode: read(addressFieldNames.zipCode),
  };
}

export function validateAddress(value: Address): string[] {
  const errors: string[] = [];
  for (const key of Object.keys(addressFieldNames) as (keyof Address)[]) {
    if (value[key].length === 0) errors.push(`${addressFieldNames[key]} is required.`);
  }
  return errors;
}

export function sameAddress(a: Address, b: Address): boolean {
  return (Object.keys(addressFieldNames) as (keyof Address)[]).every((key) => a[key] === b[key]);
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "An unknown error occurred";
}
