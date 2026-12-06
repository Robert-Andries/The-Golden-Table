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

  it("rounds decimal values to two places", () => {
    const nutritional = {
      energy: { kcal: 12.5, kj: 52.300003 },
      gramsOfFat: 9.750000381,
      gramsOfCarbohydrates: { total: 30.25, ofWhichSugar: 4.0999999 },
      gramsOfProtein: 12.3,
      gramsOfSalt: 0.85,
    };
    render(<NutritionalInformation nutritional={nutritional} />);

    expect(screen.getByText("12.5 Kcal / 52.3 KJ")).toBeInTheDocument();
    expect(screen.getByText("30.25g")).toBeInTheDocument();
    expect(screen.getByText("4.1g")).toBeInTheDocument();
    expect(screen.getByText("9.75g")).toBeInTheDocument();
    expect(screen.getByText("12.3g")).toBeInTheDocument();
    expect(screen.getByText("0.85g")).toBeInTheDocument();
  });

  it("keeps showing the same values when rendered again with them", () => {
    const nutritional = makeDish().nutritionalInformation;
    const { rerender } = render(<NutritionalInformation nutritional={nutritional} />);

    rerender(<NutritionalInformation nutritional={nutritional} />);

    expect(screen.getByText("250 Kcal / 1046 KJ")).toBeInTheDocument();
    expect(screen.getByText("1.5g")).toBeInTheDocument();
  });

  it("shows the new values when rendered again with other ones", () => {
    const nutritional = makeDish().nutritionalInformation;
    const { rerender } = render(<NutritionalInformation nutritional={nutritional} />);

    rerender(
      <NutritionalInformation
        nutritional={{
          ...nutritional,
          energy: { kcal: 100, kj: 418.4 },
          gramsOfCarbohydrates: { total: 20, ofWhichSugar: 2 },
          gramsOfFat: 5,
          gramsOfProtein: 8,
          gramsOfSalt: 0.5,
        }}
      />,
    );

    expect(screen.getByText("100 Kcal / 418.4 KJ")).toBeInTheDocument();
    expect(screen.getByText("20g")).toBeInTheDocument();
    expect(screen.getByText("2g")).toBeInTheDocument();
    expect(screen.getByText("5g")).toBeInTheDocument();
    expect(screen.getByText("8g")).toBeInTheDocument();
    expect(screen.getByText("0.5g")).toBeInTheDocument();
    expect(screen.queryByText("250 Kcal / 1046 KJ")).not.toBeInTheDocument();
  });
});
