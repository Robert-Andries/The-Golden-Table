import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Permissions } from "../../../auth/permissions";
import { makeDish, makeOrder } from "../../../test/fixtures";
import { mockApi } from "../../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../../test/render";
import AdminOrders from "./AdminOrders";

const placed = makeOrder({ id: "placed-order", status: "Placed" });
const sent = makeOrder({ id: "sent-order-id", status: "Sent" });
const cancelAsked = makeOrder({ id: "cancel-asked", status: "Confirmed", cancelRequested: true });
const staff = fakeAuth({ permissions: [Permissions.GetAllOrders, Permissions.GetOrderById] });

function renderPage(orders = [placed, sent, cancelAsked], auth = staff) {
  mockApi({ "GET /orders/get-all": { body: orders }, "GET /dishes/get-all": { body: [makeDish()] } });
  return renderWithProviders(<AdminOrders />, { auth, route: "/admin/orders", path: "/admin/orders" });
}

describe("AdminOrders", () => {
  it("lists every order with its customer", async () => {
    renderPage();

    expect(await screen.findByText("Order #PLACED-O")).toBeInTheDocument();
    expect(screen.getByText("Order #SENT-ORD")).toBeInTheDocument();
    expect(screen.getAllByText("Customer CUSTOMER")).toHaveLength(3);
  });

  it("filters by status and by cancellation request, with counts", async () => {
    const { user } = renderPage();
    await screen.findByText("Order #PLACED-O");

    expect(screen.getByRole("button", { name: "All (3)" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Sent (1)" }));
    expect(screen.getByText("Order #SENT-ORD")).toBeInTheDocument();
    expect(screen.queryByText("Order #PLACED-O")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel requested (1)" }));
    expect(screen.getByText("Order #CANCEL-A")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Rejected (0)" }));
    expect(screen.getByText("No orders match this filter.")).toBeInTheDocument();
  });

  it("links to an order only for a user allowed to open it", async () => {
    renderPage([placed], fakeAuth({ permissions: [Permissions.GetAllOrders] }));

    expect(await screen.findByText("Order #PLACED-O")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Order #/ })).not.toBeInTheDocument();
  });

  it("links each order to its detail page for staff who may open it", async () => {
    renderPage([placed]);

    expect(await screen.findByRole("link", { name: /Order #PLACED-O/ })).toHaveAttribute(
      "href",
      "/admin/orders/placed-order",
    );
  });

  it("says when there are no orders", async () => {
    renderPage([]);

    expect(await screen.findByText("No orders yet.")).toBeInTheDocument();
  });

  it("shows a failure to load the orders", async () => {
    mockApi({
      "GET /orders/get-all": { status: 403, body: { detail: "Forbidden" } },
      "GET /dishes/get-all": { body: [] },
    });
    renderWithProviders(<AdminOrders />, { auth: staff });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the orders");
  });
});
