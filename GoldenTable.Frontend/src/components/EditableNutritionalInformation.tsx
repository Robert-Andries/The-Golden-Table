import type { ReactNode } from "react";
import type { NutritionalInformation } from "../types/dish";
import styles from "./EditableNutritionalInformation.module.css";
import Input from "./Input";
import { isGreaterOrEqualTo0 } from "../common/validators";
import { KCalToKJ } from "../common/convertors";

type NutritionalProps = {
  nutritional: NutritionalInformation;
};

type NutritionalFormData = {
  errors: string[];
  enteredValues: NutritionalInformation;
};

export default function EditableNutritionalInformation({
  nutritional,
}: Readonly<NutritionalProps>): ReactNode {
  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Nutritional Information per 100g</h2>

      <div className={styles.grid}>
        <Input
          name="Energy (Kcal)"
          type="number"
          step="any"
          min="0"
          defaultText={nutritional.energy.kcal}
        />
        <Input
          name="Carbohydrates (g)"
          type="number"
          step="any"
          min="0"
          defaultText={nutritional.gramsOfCarbohydrates.total}
        />
        <Input
          name="Of which sugars (g)"
          type="number"
          step="any"
          min="0"
          defaultText={nutritional.gramsOfCarbohydrates.ofWhichSugar}
        />
        <Input
          name="Fats (g)"
          type="number"
          step="any"
          min="0"
          defaultText={nutritional.gramsOfFat}
        />
        <Input
          name="Protein (g)"
          type="number"
          step="any"
          min="0"
          defaultText={nutritional.gramsOfProtein}
        />
        <Input
          name="Salt (g)"
          type="number"
          step="any"
          min="0"
          defaultText={nutritional.gramsOfSalt}
        />
      </div>
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function getInputNutritionsFromFormData(
  formdata: FormData,
): NutritionalFormData {
  const errors: string[] = [];

  const energyValue = Number(formdata.get("Energy (Kcal)"));
  const carbohydratesValue = Number(formdata.get("Carbohydrates (g)"));
  const sugarValue = Number(formdata.get("Of which sugars (g)"));
  const fatsValue = Number(formdata.get("Fats (g)"));
  const proteinValue = Number(formdata.get("Protein (g)"));
  const saltValue = Number(formdata.get("Salt (g)"));

  if (isGreaterOrEqualTo0(energyValue) === false)
    errors.push("Energy field is invalid!");
  if (isGreaterOrEqualTo0(carbohydratesValue) === false)
    errors.push("Total carbohydrates field is invalid!");
  if (isGreaterOrEqualTo0(sugarValue) === false)
    errors.push("Sugar field is invalid!");
  if (isGreaterOrEqualTo0(fatsValue) === false)
    errors.push("Fats field is invalid!");
  if (isGreaterOrEqualTo0(proteinValue) === false)
    errors.push("Protein field is invalid!");
  if (isGreaterOrEqualTo0(saltValue) === false)
    errors.push("Salt field is invalid!");

  const output: NutritionalFormData = {
    errors,
    enteredValues: {
      energy: {
        kcal: energyValue!,
        kj: KCalToKJ(energyValue!),
      },
      gramsOfFat: fatsValue!,
      gramsOfCarbohydrates: {
        total: carbohydratesValue!,
        ofWhichSugar: sugarValue!,
      },
      gramsOfProtein: proteinValue!,
      gramsOfSalt: saltValue!,
    },
  };

  return output;
}
