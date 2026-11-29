import { fetchEditDish } from "../../../communication/dish/editDish/fetchEditDish";
import type { EditDishPayload } from "../../../communication/dish/editDish/editDishPayload";
import {
  hasMinLength,
  isGreaterThan0,
  isValidCurrency,
} from "../../../common/validators";
import { getInputNutritionsFromFormData } from "../../../components/EditableNutritionalInformation";
import type { Dish, NutritionalInformation } from "../../../types/dish";
import type { DishTag } from "../../../types/dishTag";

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

export async function editAction(
  prevFormState: unknown,
  formData: FormData,
  originalData: Dish,
  activeTags: string[],
  tagData: DishTag[],
  imageIds: string[]
): Promise<ActionObject> {
  if(prevFormState !== FormData) {
    // TODO return if that is the case
  }

  const errors: string[] = [];
  const nameValue = formData.get("Name") as string;
  const descriptionValue = formData.get("Description") as string;
  const basePriceValue = Number(formData.get("Base price amount"));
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

  const payload: EditDishPayload = {
    name: nameValue,
    description: descriptionValue,
    basePriceAmount: basePriceValue,
    basePriceCurrency: basePriceCurrencyValue,
    dishSizes: originalData.sizes || [],
    nutritionalInformation: {
      kcal: nutritionalInfoValue.enteredValues.energy.kcal,
      gramsOfFat: nutritionalInfoValue.enteredValues.gramsOfFat,
      gramsOfCarbohydrates: nutritionalInfoValue.enteredValues.gramsOfCarbohydrates.total,
      gramsOfSugar: nutritionalInfoValue.enteredValues.gramsOfCarbohydrates.ofWhichSugar,
      gramsOfProtein: nutritionalInfoValue.enteredValues.gramsOfProtein,
      gramsOfSalt: nutritionalInfoValue.enteredValues.gramsOfSalt
    },
    imageIds: imageIds,
    dishCategory: originalData.category,
    tagIds: tagIds
  };

  try {
    await fetchEditDish(originalData.id, payload);
    output.success = true;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Failed to update dish";
    output.errors!.push(errorMessage);
  }

  return output;
}
