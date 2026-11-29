import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { address } from "../../test/fixtures";
import AddressFields from "./AddressFields";

const labels = ["County", "City", "Street", "Street number", "Zip code"];

describe("AddressFields", () => {
  it("renders an empty field for every part of the address", () => {
    render(<AddressFields />);

    for (const label of labels) {
      expect(screen.getByLabelText(label)).toHaveValue("");
    }
  });

  it("fills the fields from an existing address", () => {
    render(<AddressFields defaultAddress={address} />);

    expect(screen.getByLabelText("County")).toHaveValue("Cluj");
    expect(screen.getByLabelText("City")).toHaveValue("Cluj-Napoca");
    expect(screen.getByLabelText("Street")).toHaveValue("Main Street");
    expect(screen.getByLabelText("Street number")).toHaveValue("10");
    expect(screen.getByLabelText("Zip code")).toHaveValue("400000");
  });

  it("helps the browser autofill the address", () => {
    render(<AddressFields />);

    expect(screen.getByLabelText("City")).toHaveAttribute("autocomplete", "address-level2");
    expect(screen.getByLabelText("Zip code")).toHaveAttribute("autocomplete", "postal-code");
  });
});
