import type { Dish } from "../types/dish";
import type { DishTag } from "../types/dishTag";
import type { Image } from "../types/image";
import type { Address, Order } from "../types/order";

export function makeDish(overrides: Partial<Dish> = {}): Dish {
  return {
    id: "dish-1",
    name: "Pizza Margherita",
    description: "Tomato, mozzarella and basil",
    basePriceAmount: 30,
    basePriceCurrency: "RON",
    category: "Main Course",
    tags: ["Italian"],
    nutritionalInformation: {
      energy: { kcal: 250, kj: 1046 },
      gramsOfFat: 10,
      gramsOfCarbohydrates: { total: 30, ofWhichSugar: 4 },
      gramsOfProtein: 12,
      gramsOfSalt: 1.5,
    },
    imagesUris: [],
    imageIds: [],
    sizes: [],
    ...overrides,
  };
}

export function makeTag(overrides: Partial<DishTag> = {}): DishTag {
  return { id: "tag-1", value: "Italian", ...overrides };
}

export function makeImage(overrides: Partial<Image> = {}): Image {
  return {
    id: "image-1",
    uri: "https://images.test/pizza.png",
    name: "Pizza",
    description: "A pizza fresh from the oven",
    ...overrides,
  };
}

export const address: Address = {
  county: "Cluj",
  city: "Cluj-Napoca",
  street: "Main Street",
  streetNumber: "10",
  zipCode: "400000",
};

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "aaaaaaaa-1111-2222-3333-444444444444",
    customerId: "customer-1",
    status: "Placed",
    cancelRequested: false,
    totalPriceAmount: 60,
    totalPriceCurrency: "RON",
    items: [{ dishId: "dish-1", sizeName: null, quantity: 2 }],
    address,
    createdOnUtc: "2026-11-29T10:00:00Z",
    modifiedOnUtc: "2026-11-29T10:00:00Z",
    version: 3,
    ...overrides,
  };
}
