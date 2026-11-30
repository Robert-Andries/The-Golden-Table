import { ApplicationError } from "../../../common/ApplicationError";

/** The part of the dish a 422 answer carries that the client needs: which dish the key created. */
export type CreatedDish = {
  id: string;
};

/**
 * The form's key already created a dish, from values that have changed since (the earlier try's response was
 * lost). Carries that dish so the changes can be saved to it instead of creating a second dish.
 */
export default class DishAlreadyCreatedError extends ApplicationError {
  public readonly dish: CreatedDish;

  constructor(dish: CreatedDish) {
    super("This dish was already created, from different values.", 422);
    this.name = "DishAlreadyCreatedError";
    this.dish = dish;
  }
}
