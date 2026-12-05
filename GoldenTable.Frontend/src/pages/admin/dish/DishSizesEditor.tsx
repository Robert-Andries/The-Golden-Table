import { useState } from "react";
import { newUuid } from "../../../common/uuid";
import Input from "../../../components/Input";
import type { Size } from "../../../types/dish";
import { sizeFieldNames } from "./dishSizes";
import styles from "./EditDish.module.css";

type Props = {
  initialSizes?: Size[];
  disabled: boolean;
};

function createSizeRow(size?: Size) {
  return {
    id: newUuid(),
    name: size?.name ?? "",
    priceAdded: String(size?.priceAdded ?? 0),
    weight: size ? String(size.weight) : "",
  };
}

export default function DishSizesEditor({ initialSizes, disabled }: Readonly<Props>) {
  const [rows, setRows] = useState(() => (initialSizes ?? []).map(createSizeRow));

  function updateRow(id: string, field: keyof Size, value: string) {
    setRows(current => current.map(row => row.id === id ? { ...row, [field]: value } : row));
  }

  function addRow() {
    const row = createSizeRow();
    setRows(current => [...current, row]);
  }

  return (
    <section className={styles.sizes}>
      <div className={styles.sizesHeader}>
        <h2>Dish sizes</h2>
        <button type="button" className={styles.secondaryButton} disabled={disabled} onClick={addRow}>
          Add size
        </button>
      </div>
      {rows.map((row, index) => (
        <fieldset key={row.id} className={styles.sizeRow} disabled={disabled}>
          <legend>Size {index + 1}</legend>
          <Input
            name={sizeFieldNames.name}
            type="text"
            value={row.name}
            onChange={event => updateRow(row.id, "name", event.target.value)}
          />
          <div className={styles.sizeAmounts}>
            <Input
              name={sizeFieldNames.weight}
              type="number"
              step="any"
              value={row.weight}
              onChange={event => updateRow(row.id, "weight", event.target.value)}
            />
            <Input
              name={sizeFieldNames.priceAdded}
              type="number"
              step="any"
              value={row.priceAdded}
              onChange={event => updateRow(row.id, "priceAdded", event.target.value)}
            />
          </div>
          <button
            type="button"
            className={styles.secondaryButton}
            aria-label={`Remove size ${index + 1}`}
            onClick={() => setRows(current => current.filter(size => size.id !== row.id))}
          >
            Remove size
          </button>
        </fieldset>
      ))}
    </section>
  );
}
