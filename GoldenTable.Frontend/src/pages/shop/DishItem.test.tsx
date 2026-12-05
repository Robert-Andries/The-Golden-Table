import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish } from "../../test/fixtures";
import { mockApi } from "../../test/mockApi";
import { renderWithProviders } from "../../test/render";
import DishItem from "./DishItem";

function renderDish() {
  return renderWithProviders(<DishItem />, { route: "/shop/dish-1", path: "/shop/:id" });
}

describe("DishItem", () => {
  it("loads the dish from the id in the URL and shows its details", async () => {
    const api = mockApi({
      "GET /dishes/id/dish-1": { body: makeDish({ imagesUris: ["https://img.test/a.png"] }), delayMs: 20 },
    });
    renderDish();

    expect(screen.getByText("Loading dish details...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Pizza Margherita", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Tomato, mozzarella and basil")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "30.00 RON" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nutritional Information per 100g" })).toBeInTheDocument();
    expect(api.calls("/dishes/id/dish-1")).toHaveLength(1);
  });

  it("switches the main image from the thumbnails", async () => {
    mockApi({
      "GET /dishes/id/dish-1": { body: makeDish({ imagesUris: ["https://img.test/a.png", "https://img.test/b.png"] }) },
    });
    const { user } = renderDish();
    const main = await screen.findByRole("img", { name: "Pizza Margherita" });

    await user.click(screen.getAllByRole("button", { name: /^Show Pizza Margherita picture/ })[1]);

    expect(main).toHaveAttribute("src", "https://img.test/b.png");
  });

  it("shows why the dish could not be loaded", async () => {
    mockApi({ "GET /dishes/id/dish-1": { status: 404, body: { detail: "Dish not found" } } });
    renderDish();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the dish");
    expect(screen.getByRole("alert")).toHaveTextContent("Dish not found");
  });
});
