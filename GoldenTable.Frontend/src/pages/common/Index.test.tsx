import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { currentPath, renderWithProviders } from "../../test/render";
import Index from "./Index";

describe("Index", () => {
  it("welcomes the user and leads to the menu", async () => {
    const { user } = renderWithProviders(<Index />);

    expect(screen.getByRole("heading", { name: "Welcome to The Golden Table" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Explore Our Menu" }));

    expect(currentPath()).toBe("/shop");
  });
});
