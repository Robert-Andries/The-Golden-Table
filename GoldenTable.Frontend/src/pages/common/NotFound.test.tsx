import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../../test/render";
import NotFound from "./NotFound";

describe("NotFound", () => {
  it("says the page does not exist and links back home", () => {
    renderWithProviders(<NotFound />);

    expect(screen.getByRole("heading", { name: "404 - Not Found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/");
  });
});
