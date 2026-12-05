import createDish from "../../../communication/dish/createDish/createDish";
import type { CreateDishPayload } from "../../../communication/dish/createDish/createDishPayload";
import {
  hasMinLength,
  isGreaterThan0,
  isValidCurrency,
} from "../../../common/validators";
import { getInputNutritionsFromFormData } from "../../../components/EditableNutritionalInformation";
import type { NutritionalInformation } from "../../../types/dish";
import type { DishTag } from "../../../types/dishTag";
import { readDishSizes } from "./dishSizes";

export type ActionObject = {
  errors: string[] | null;
  success?: boolean;
  enteredValues: {
    name: string;
    description: string;
    basePriceAmount: number;
    basePriceCurrency: string;
    nutritionalInformation: NutritionalInformation;
  };
};

export async function addAction(
  _prevFormState: unknown,
  formData: FormData,
  activeTags: string[],
  tagData: DishTag[],
  imageIds: string[],
  /** The form's key: the same on every submit, so a retry can't create the dish twice. */
  idempotencyKey: string
): Promise<ActionObject> {
  const nameValue = formData.get("Name") as string;
  const descriptionValue = formData.get("Description") as string;
  const basePriceValue = Number(formData.get("Base price amount"));
  const { sizes, errors } = readDishSizes(formData, basePriceValue);
  const basePriceCurrencyValue = formData.get("Base price currency") as string;
  const nutritionalInfoValue = getInputNutritionsFromFormData(formData);

  if (hasMinLength(nameValue, 3) === false)
    errors.push("Name has to be at least 3 characters long!");
  if (hasMinLength(descriptionValue, 5) === false)
    errors.push("Description has to be at least 5 characters long!");
  if (isGreaterThan0(basePriceValue) === false)
    errors.push("Base price has to be greater than 0!");
  if (isValidCurrency(basePriceCurrencyValue) === false)
    errors.push("Currency is not valid!");
  if (nutritionalInfoValue.errors.length > 0)
    errors.push(...nutritionalInfoValue.errors);

  const output: ActionObject = {
    errors,
    success: false,
    enteredValues: {
      name: nameValue,
      description: descriptionValue,
      basePriceAmount: basePriceValue,
      basePriceCurrency: basePriceCurrencyValue,
      nutritionalInformation: nutritionalInfoValue.enteredValues
    },
  };

  if (errors.length > 0) {
    return output;
  }
  
  const tagIds = activeTags
    .map(tagValue => tagData.find(t => t.value === tagValue)?.id)
    .filter(id => id !== undefined);

  const payload: CreateDishPayload = {
    name: nameValue,
    description: descriptionValue,
    basePriceAmount: basePriceValue,
    basePriceCurrency: basePriceCurrencyValue,
    dishSizes: sizes,
    nutritionalInformation: {
      kcal: nutritionalInfoValue.enteredValues.energy.kcal,
      gramsOfFat: nutritionalInfoValue.enteredValues.gramsOfFat,
      gramsOfCarbohydrates: nutritionalInfoValue.enteredValues.gramsOfCarbohydrates.total,
      gramsOfSugar: nutritionalInfoValue.enteredValues.gramsOfCarbohydrates.ofWhichSugar,
      gramsOfProtein: nutritionalInfoValue.enteredValues.gramsOfProtein,
      gramsOfSalt: nutritionalInfoValue.enteredValues.gramsOfSalt
    },
    imageIds: imageIds,
    dishCategory: "Main Course",
    tagIds: tagIds
  };

  try {
    await createDish(payload, idempotencyKey);
    output.success = true;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Failed to create dish";
    output.errors!.push(errorMessage);
  }

  return output;
}

