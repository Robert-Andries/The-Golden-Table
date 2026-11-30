import { ApplicationError } from "../../../common/ApplicationError";
import { fetchEditDish } from "../editDish/fetchEditDish";
import type { CreateDishPayload } from "./createDishPayload";
import DishAlreadyCreatedError from "./dishAlreadyCreatedError";
import { fetchCreateDish } from "./fetchCreateDish";

/**
 * Creates the dish. When the key already created one (an earlier try went through but its response was lost,
 * and the form changed since), the form is saved to that dish instead of creating a second one.
 */
export default async function createDish(payload: CreateDishPayload, idempotencyKey: string): Promise<void> {
  try {
    await fetchCreateDish(payload, idempotencyKey);
  } catch (error: unknown) {
    if (!(error instanceof DishAlreadyCreatedError)) throw error;
    await saveFormToDish(error.dish.id, payload);
  }
}

async function saveFormToDish(dishId: string, payload: CreateDishPayload): Promise<void> {
  try {
    // Edit takes the same body as create and leaves unchanged values alone
    await fetchEditDish(dishId, payload);
  } catch (error: unknown) {
    // Nothing is lost: the next try gets the same answer and saves the form again
    const reason = error instanceof Error ? error.message : "An unknown error occurred";
    throw new ApplicationError(
      `This dish was already created, but your latest changes could not be saved to it: ${reason}`,
      error instanceof ApplicationError ? error.statusCode : 500,
      error,
    );
  }
}
