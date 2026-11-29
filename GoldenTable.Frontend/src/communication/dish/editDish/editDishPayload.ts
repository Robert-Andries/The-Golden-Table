import type { CreateDishPayload } from "../createDish/createDishPayload";

/** The edit endpoint takes the same body as create; the dish id goes in the URL. */
export type EditDishPayload = CreateDishPayload;
