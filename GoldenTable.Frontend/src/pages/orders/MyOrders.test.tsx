import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Permissions } from "../../auth/permissions";
import { makeDish, makeOrder } from "../../test/fixtures";
import { mockApi } from "../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../test/render";
import MyOrders from "./MyOrders";

const auth = fakeAuth({ permissions: [Permissions.ViewOwnOrders] });

describe("MyOrders", () => {
  it("lists the customer's orders", async () => {
    mockApi({
      "GET /orders/my-orders": { body: [makeOrder()], delayMs: 20 },
      "GET /dishes/get-all": { body: [makeDish()] },
    });
    renderWithProviders(<MyOrders />, { auth });

    expect(screen.getByText("Loading your orders...")).toBeInTheDocument();
    expect(await screen.findByText("Order #AAAAAAAA")).toBeInTheDocument();
    expect(await screen.findByText("2 × Pizza Margherita")).toBeInTheDocument();
  });

  it("invites a customer with no orders to the shop", async () => {
    mockApi({ "GET /orders/my-orders": { body: [] }, "GET /dishes/get-all": { body: [] } });
    renderWithProviders(<MyOrders />, { auth });

    expect(await screen.findByText("You have not placed any order yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/shop");
  });

  it("shows a failure to load the orders", async () => {
    mockApi({
      "GET /orders/my-orders": { status: 403, body: { detail: "Forbidden" } },
      "GET /dishes/get-all": { body: [] },
    });
    renderWithProviders(<MyOrders />, { auth });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your orders");
  });

  it("still lists the orders when the dishes fail, and says so", async () => {
    mockApi({
      "GET /orders/my-orders": { body: [makeOrder()] },
      "GET /dishes/get-all": { status: 404, body: { detail: "Not found" } },
    });
    renderWithProviders(<MyOrders />, { auth });

    expect(await screen.findByRole("alert")).toHaveTextContent("Dish names and prices could not be loaded");
    expect(screen.getByText("Order #AAAAAAAA")).toBeInTheDocument();
  });
});
