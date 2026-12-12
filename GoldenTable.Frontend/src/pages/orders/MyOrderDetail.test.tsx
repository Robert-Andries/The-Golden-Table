import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Permissions, type Permission } from "../../auth/permissions";
import { makeDish, makeOrder } from "../../test/fixtures";
import { mockApi, type Routes } from "../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../test/render";
import type { Order } from "../../types/order";
import MyOrderDetail from "./MyOrderDetail";

const allCustomerPermissions: Permission[] = [
  Permissions.ViewOwnOrders,
  Permissions.ModifyItems,
  Permissions.UpdateAddress,
  Permissions.RequestCancel,
];

function renderDetail(order: Order, permissions = allCustomerPermissions, routes: Routes = {}, state?: unknown) {
  const api = mockApi({
    [`GET /orders/my-orders/${order.id}`]: { body: order },
    "GET /dishes/get-all": { body: [makeDish()] },
    ...routes,
  });
  const result = renderWithProviders(<MyOrderDetail />, {
    route: `/orders/${order.id}`,
    path: "/orders/:id",
    auth: fakeAuth({ permissions }),
    state,
  });
  return { ...result, api };
}

describe("MyOrderDetail", () => {
  it("shows the order and every action the customer may take", async () => {
    renderDetail(makeOrder());

    expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Order #AAAAAAAA" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Modify items" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change address" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request cancellation" })).toBeInTheDocument();
  });

  it("shows only the actions the customer holds the permission for", async () => {
    renderDetail(makeOrder(), [Permissions.ViewOwnOrders, Permissions.UpdateAddress]);

    expect(await screen.findByRole("button", { name: "Change address" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Modify items" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Request cancellation" })).not.toBeInTheDocument();
  });

  it("only allows a cancellation request during preparation", async () => {
    renderDetail(makeOrder({ status: "Preparing" }));

    expect(await screen.findByRole("button", { name: "Request cancellation" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Modify items" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change address" })).not.toBeInTheDocument();
  });

  it("offers no change on a finished order", async () => {
    renderDetail(makeOrder({ status: "Sent" }));

    expect(await screen.findByText("This order is sent and can no longer be changed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Modify items" })).not.toBeInTheDocument();
  });

  it("requests the cancellation after confirmation and reports it", async () => {
    const order = makeOrder();
    const { user, api } = renderDetail(order, allCustomerPermissions, {
      [`POST /orders/request-cancel/${order.id}`]: { status: 204 },
    });

    await user.click(await screen.findByRole("button", { name: "Request cancellation" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Your cancellation request was sent.")).toBeInTheDocument();
    expect(api.calls(`/orders/request-cancel/${order.id}`)[0].body).toEqual({ expectedVersion: 3 });
  });

  it("shows a refused cancellation", async () => {
    const order = makeOrder();
    const { user } = renderDetail(order, allCustomerPermissions, {
      [`POST /orders/request-cancel/${order.id}`]: { status: 409, body: { detail: "Too late to cancel" } },
    });

    await user.click(await screen.findByRole("button", { name: "Request cancellation" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too late to cancel");
  });

  it("disables the cancellation once it was requested", async () => {
    renderDetail(makeOrder({ cancelRequested: true }));

    expect(await screen.findByRole("button", { name: "Cancellation requested" })).toBeDisabled();
  });

  it("opens the item and address editors", async () => {
    const { user } = renderDetail(makeOrder());

    await user.click(await screen.findByRole("button", { name: "Modify items" }));
    expect(screen.getByRole("heading", { name: "Modify items" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Change address" }));
    expect(screen.getByRole("heading", { name: "Change delivery address" })).toBeInTheDocument();
  });

  it("shows the message passed by the previous page", async () => {
    renderDetail(makeOrder(), allCustomerPermissions, {}, { message: "Your order was placed!" });

    expect(await screen.findByText("Your order was placed!")).toBeInTheDocument();
  });

  it("shows a failure to load the order", async () => {
    const order = makeOrder();
    renderDetail(order, allCustomerPermissions, {
      [`GET /orders/my-orders/${order.id}`]: { status: 404, body: { detail: "Order not found" } },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the order");
  });
});
