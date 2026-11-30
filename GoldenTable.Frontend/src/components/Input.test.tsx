import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import Input from "./Input";

describe("Input", () => {
  it("labels the field with its name and shows the default value", () => {
    render(<Input name="Name" type="text" defaultText="Pizza" />);

    const field = screen.getByLabelText("Name");
    expect(field).toHaveValue("Pizza");
    expect(field).toHaveAttribute("name", "Name");
  });

  it("lets the user replace the value", async () => {
    const user = userEvent.setup();
    render(<Input name="Description" type="text" defaultText="" />);

    await user.type(screen.getByLabelText("Description"), "Spicy");

    expect(screen.getByLabelText("Description")).toHaveValue("Spicy");
  });

  it("passes other attributes through to the input", () => {
    render(<Input name="Price" type="number" defaultText={5} min={1} />);

    const field = screen.getByLabelText("Price");
    expect(field).toHaveValue(5);
    expect(field).toHaveAttribute("min", "1");
  });

  it("gives two fields with the same name distinct ids", () => {
    render(
      <>
        <Input name="City" type="text" defaultText="a" />
        <Input name="City" type="text" defaultText="b" />
      </>,
    );

    const [first, second] = screen.getAllByLabelText("City");
    expect(first.id).not.toBe(second.id);
  });
});
