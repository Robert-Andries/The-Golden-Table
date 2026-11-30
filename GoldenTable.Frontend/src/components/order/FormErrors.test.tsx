import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FormErrors from "./FormErrors";

describe("FormErrors", () => {
  it("renders nothing without errors", () => {
    const { container } = render(<FormErrors errors={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("announces every error", () => {
    render(<FormErrors errors={["City is required.", "Add at least one dish."]} />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("City is required.");
    expect(alert).toHaveTextContent("Add at least one dish.");
  });
});
