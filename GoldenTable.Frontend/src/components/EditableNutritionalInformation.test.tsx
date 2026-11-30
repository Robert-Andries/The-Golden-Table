import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish } from "../test/fixtures";
import EditableNutritionalInformation, { getInputNutritionsFromFormData } from "./EditableNutritionalInformation";

function formData(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const validValues = {
  "Energy (Kcal)": "100",
  "Carbohydrates (g)": "20",
  "Of which sugars (g)": "5",
  "Fats (g)": "3",
  "Protein (g)": "8",
  "Salt (g)": "0.5",
};

describe("EditableNutritionalInformation", () => {
  it("fills one numeric field per value", () => {
    render(<EditableNutritionalInformation nutritional={makeDish().nutritionalInformation} />);

    expect(screen.getByLabelText("Energy (Kcal)")).toHaveValue(250);
    expect(screen.getByLabelText("Carbohydrates (g)")).toHaveValue(30);
    expect(screen.getByLabelText("Of which sugars (g)")).toHaveValue(4);
    expect(screen.getByLabelText("Fats (g)")).toHaveValue(10);
    expect(screen.getByLabelText("Protein (g)")).toHaveValue(12);
    expect(screen.getByLabelText("Salt (g)")).toHaveValue(1.5);
  });
});

describe("getInputNutritionsFromFormData", () => {
  it("reads the values and derives kJ from kcal", () => {
    const result = getInputNutritionsFromFormData(formData(validValues));

    expect(result.errors).toEqual([]);
    expect(result.enteredValues).toEqual({
      energy: { kcal: 100, kj: expect.closeTo(418.4, 5) },
      gramsOfFat: 3,
      gramsOfCarbohydrates: { total: 20, ofWhichSugar: 5 },
      gramsOfProtein: 8,
      gramsOfSalt: 0.5,
    });
  });

  it("rejects negative values, one error per field", () => {
    const result = getInputNutritionsFromFormData(
      formData({ ...validValues, "Fats (g)": "-1", "Salt (g)": "-2" }),
    );

    expect(result.errors).toEqual(["Fats field is invalid!", "Salt field is invalid!"]);
  });
});
