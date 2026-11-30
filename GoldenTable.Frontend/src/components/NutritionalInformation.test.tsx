import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish } from "../test/fixtures";
import NutritionalInformation from "./NutritionalInformation";

describe("NutritionalInformation", () => {
  it("shows every nutritional value of the dish", () => {
    render(<NutritionalInformation nutritional={makeDish().nutritionalInformation} />);

    expect(screen.getByRole("heading", { name: "Nutritional Information per 100g" })).toBeInTheDocument();
    expect(screen.getByText("250 Kcal / 1046 KJ")).toBeInTheDocument();
    expect(screen.getByText("30g")).toBeInTheDocument();
    expect(screen.getByText("4g")).toBeInTheDocument();
    expect(screen.getByText("10g")).toBeInTheDocument();
    expect(screen.getByText("12g")).toBeInTheDocument();
    expect(screen.getByText("1.5g")).toBeInTheDocument();
  });
});
