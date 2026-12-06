import type { ReactNode } from "react";
import type { NutritionalInformation } from "../types/dish";
import styles from "./NutritionalInformation.module.css";
import { roundForDisplay as round } from "../common/convertors";

type NutritionalProps = {
    nutritional: NutritionalInformation;
};

export default function NutritionalInformation({ nutritional }: Readonly<NutritionalProps>): ReactNode {
  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Nutritional Information per 100g</h2>
      
      <div className={styles.list}>
        <div className={styles.item}>
          <h3 className={styles.label}>Energy</h3>
          <p className={styles.value}>{round(nutritional.energy.kcal)} Kcal / {round(nutritional.energy.kj)} KJ</p>
        </div>

        <div className={styles.item}>
          <h3 className={styles.label}>Carbohydrates</h3>
          <p className={styles.value}>{round(nutritional.gramsOfCarbohydrates.total)}g</p>
        </div>
        <div className={styles.subItem}>
          <h3 className={styles.label}>Of which sugars</h3>
          <p className={styles.value}>{round(nutritional.gramsOfCarbohydrates.ofWhichSugar)}g</p>
        </div>

        <div className={styles.item}>
          <h3 className={styles.label}>Fats</h3>
          <p className={styles.value}>{round(nutritional.gramsOfFat)}g</p>
        </div>

        <div className={styles.item}>
          <h3 className={styles.label}>Protein</h3>
          <p className={styles.value}>{round(nutritional.gramsOfProtein)}g</p>
        </div>

        <div className={styles.item}>
          <h3 className={styles.label}>Salt</h3>
          <p className={styles.value}>{round(nutritional.gramsOfSalt)}g</p>
        </div>
      </div>
    </div>
  );
}