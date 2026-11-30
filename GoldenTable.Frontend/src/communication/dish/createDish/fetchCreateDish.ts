import type { CreateDishPayload } from "./createDishPayload";
import baseUrl from "../../common/baseUrl";
import fetchError from "../../common/fetchError";
import apiFetch from "../../common/apiFetch";
import DishAlreadyCreatedError, { type CreatedDish } from "./dishAlreadyCreatedError";

/**
 * Creates a dish. Sending the same payload again with the same key answers like the first time without creating
 * another dish; a different payload with that key throws DishAlreadyCreatedError.
 */
export async function fetchCreateDish(payload: CreateDishPayload, idempotencyKey: string) {
  const url = baseUrl + `/dishes/create`;

  const response = await apiFetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 422) {
    const created = await readCreatedDish(response.clone());
    if (created) throw new DishAlreadyCreatedError(created);
  }

  if (!response.ok) {
    throw await fetchError.createAsync('Failed to create dish', response);
  }
}

/** The dish a 422 answer reports as already created, if the body carries one. */
async function readCreatedDish(response: Response): Promise<CreatedDish | null> {
  try {
    const body: unknown = await response.json();
    if (body === null || typeof body !== "object") return null;
    const dish = (body as Record<string, unknown>).dish;
    if (dish === null || typeof dish !== "object") return null;
    const id = (dish as Record<string, unknown>).id;
    return typeof id === "string" ? { id } : null;
  } catch {
    return null;
  }
}
