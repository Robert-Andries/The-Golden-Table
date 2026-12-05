import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish } from "../../test/fixtures";
import { currentPath, renderWithProviders } from "../../test/render";
import ShopDishCard from "./ShopDishCard";

describe("ShopDishCard", () => {
  it("shows the name, the tags and a link to the dish", async () => {
    const { user } = renderWithProviders(<ShopDishCard dish={makeDish({ tags: ["Italian", "Vegetarian"] })} />, {
      route: "/shop",
      path: "/shop",
    });

    expect(screen.getByRole("heading", { name: "Pizza Margherita" })).toBeInTheDocument();
    expect(screen.getByText("Vegetarian")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "View Details" }));

    expect(currentPath()).toBe("/shop/dish-1");
  });

  it("uses a placeholder when the dish has no images", () => {
    renderWithProviders(<ShopDishCard dish={makeDish()} />);

    expect(screen.getByRole("img", { name: "Pizza Margherita" })).toHaveAttribute(
      "src",
      expect.stringContaining("default-placeholder-food"),
    );
    expect(screen.queryByRole("button", { name: /picture/ })).not.toBeInTheDocument();
  });

  it("switches the main image when a thumbnail is clicked", async () => {
    const dish = makeDish({ imagesUris: ["https://img.test/1.png", "https://img.test/2.png"] });
    const { user } = renderWithProviders(<ShopDishCard dish={dish} />);
    const main = screen.getByRole("img", { name: "Pizza Margherita" });
    expect(main).toHaveAttribute("src", "https://img.test/1.png");

    await user.click(screen.getAllByRole("button", { name: /^Show Pizza Margherita picture/ })[1]);

    expect(main).toHaveAttribute("src", "https://img.test/2.png");
  });
});
