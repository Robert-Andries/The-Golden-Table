import { screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../../test/render";
import RootLayout from "./RootLayout";

describe("RootLayout", () => {
  it("puts the header above the current page", () => {
    renderWithProviders(null, {
      route: "/shop",
      routes: (
        <Route path="/" element={<RootLayout />}>
          <Route path="shop" element={<p>Shop page</p>} />
        </Route>
      ),
    });

    expect(screen.getByRole("banner")).toHaveTextContent("The Golden Table");
    expect(screen.getByRole("main")).toHaveTextContent("Shop page");
  });
});
