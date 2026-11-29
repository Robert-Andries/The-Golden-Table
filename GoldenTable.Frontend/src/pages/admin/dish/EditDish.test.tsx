import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish, makeTag } from "../../../test/fixtures";
import { mockApi, type Routes } from "../../../test/mockApi";
import { renderWithProviders } from "../../../test/render";
import EditDish from "./EditDish";

function renderPage(routes: Routes) {
  mockApi({
    "GET /dishes/id/dish-1": { body: makeDish() },
    "GET /dishes/tags/get-all": { body: [makeTag()] },
    ...routes,
  });
  return renderWithProviders(<EditDish />, { route: "/admin/edit/dish-1", path: "/admin/edit/:id" });
}

describe("EditDish", () => {
  it("loads the dish from the URL and the tags, then shows the filled form", async () => {
    renderPage({ "GET /dishes/id/dish-1": { body: makeDish(), delayMs: 20 } });

    expect(screen.getByText("Loading dish details...")).toBeInTheDocument();
    expect(await screen.findByLabelText("Name")).toHaveValue("Pizza Margherita");
  });

  it("names the dish as the failed request", async () => {
    renderPage({ "GET /dishes/id/dish-1": { status: 404, body: { detail: "Dish not found" } } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the dish");
  });

  it("names the tags as the failed request", async () => {
    renderPage({ "GET /dishes/tags/get-all": { status: 403, body: { detail: "Forbidden" } } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the tags");
  });
});
