export type Size = {
  name: string;
  priceAdded: number;
  weight: number;
};

export type Energy = {
  kcal: number;
  kj: number;
};

export type Carbohydrates = {
  total: number;
  ofWhichSugar: number;
};

export type NutritionalInformation = {
  energy: Energy;
  gramsOfFat: number;
  gramsOfCarbohydrates: Carbohydrates;
  gramsOfProtein: number;
  gramsOfSalt: number;
};

export type Dish = {
  id: string;
  name: string;
  description: string;
  basePriceAmount: number;
  basePriceCurrency: string;
  category: string;
  tags: string[];
  nutritionalInformation: NutritionalInformation;
  imagesUris: string[];
  imageIds: string[];
  sizes: Size[];
};
