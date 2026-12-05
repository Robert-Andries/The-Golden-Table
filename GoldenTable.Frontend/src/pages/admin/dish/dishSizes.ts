import type { Size } from "../../../types/dish";

export const sizeFieldNames = {
  name: "Size name",
  priceAdded: "Price adjustment",
  weight: "Weight (g)",
} as const;

export function readDishSizes(formData: FormData, basePrice: number) {
  const prices = formData.getAll(sizeFieldNames.priceAdded);
  const weights = formData.getAll(sizeFieldNames.weight);
  const names = new Set<string>();
  const errors: string[] = [];

  const sizes: Size[] = formData.getAll(sizeFieldNames.name).map((value, index) => {
    // Size fields are text inputs, so a File here means the form is malformed: treat it as a missing name
    const name = typeof value === "string" ? value : "";
    const priceAdded = Number(prices[index] || Number.NaN);
    const weight = Number(weights[index]);
    const label = `Size ${index + 1}`;

    if (!name.trim()) errors.push(`${label} needs a name.`);
    else if (names.has(name)) errors.push(`${label} needs a unique name.`);
    names.add(name);
    if (!Number.isFinite(priceAdded)) errors.push(`${label} needs a price adjustment. Enter 0 for the base price.`);
    else if (priceAdded < -basePrice) errors.push(`${label} must cost at least 0 after the price adjustment.`);
    if (!Number.isFinite(weight) || weight <= 0) errors.push(`${label} needs a weight greater than 0 g.`);

    return { name, priceAdded, weight };
  });

  return { sizes, errors };
}
