import type { Size } from "../../../types/dish";

/** Flat nutritional values, as the dish create/edit endpoints expect them. */
export type DishNutritionalInformationPayload = {
  kcal: number;
  gramsOfFat: number;
  gramsOfCarbohydrates: number;
  gramsOfSugar: number;
  gramsOfProtein: number;
  gramsOfSalt: number;
};

export type CreateDishPayload = {
  name: string;
  description: string;
  basePriceAmount: number;
  basePriceCurrency: string;
  dishSizes: Size[];
  nutritionalInformation: DishNutritionalInformationPayload;
  imageIds: string[];
  dishCategory: string;
  tagIds: string[];
};
