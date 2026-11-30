import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish } from "../../test/fixtures";
import { mockApi } from "../../test/mockApi";
import { renderWithProviders } from "../../test/render";
import Shop from "./Shop";

const pizza = makeDish({ id: "pizza", name: "Pizza", tags: ["Italian"] });
const soup = makeDish({ id: "soup", name: "Soup", description: "Hot tomato soup", tags: ["Vegan"] });

describe("Shop", () => {
  it("shows a loading state, then every dish", async () => {
    mockApi({ "GET /dishes/get-all": { body: [pizza, soup], delayMs: 20 } });
    renderWithProviders(<Shop />);

    expect(screen.getByText("Loading dishes, please wait...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Pizza" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Soup" })).toBeInTheDocument();
  });

  it("filters the dishes by name, description and tag", async () => {
    mockApi({ "GET /dishes/get-all": { body: [pizza, soup] } });
    const { user } = renderWithProviders(<Shop />);
    const search = await screen.findByPlaceholderText("Search for a delicious dish...");

    await user.type(search, "hot");
    expect(screen.queryByRole("heading", { name: "Pizza" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Soup" })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "ITALIAN");
    expect(screen.getByRole("heading", { name: "Pizza" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Soup" })).not.toBeInTheDocument();
  });

  it("filters by category whatever the case typed", async () => {
    const dessert = makeDish({ id: "cake", name: "Cake", description: "Sweet", category: "Dessert", tags: [] });
    mockApi({ "GET /dishes/get-all": { body: [pizza, dessert] } });
    const { user } = renderWithProviders(<Shop />);

    await user.type(await screen.findByPlaceholderText("Search for a delicious dish..."), "Dessert");

    expect(screen.getByRole("heading", { name: "Cake" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Pizza" })).not.toBeInTheDocument();
  });

  it("says when the menu is empty", async () => {
    mockApi({ "GET /dishes/get-all": { body: [] } });
    renderWithProviders(<Shop />);

    expect(await screen.findByText("No dishes found!")).toBeInTheDocument();
  });

  it("shows a failed load and loads again on retry", async () => {
    let attempt = 0;
    const api = mockApi({
      "GET /dishes/get-all": () =>
        ++attempt === 1 ? { status: 404, body: { detail: "Menu not found" } } : { body: [pizza] },
    });
    const { user } = renderWithProviders(<Shop />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the menu. An error occurred while fetching all the dishes: Menu not found.",
    );
    // A 4xx is permanent: it is not retried on its own
    expect(api.calls("/dishes/get-all")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Pizza" })).toBeInTheDocument();
  });
});
