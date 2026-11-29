import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Permissions, StaffOrderPermissions } from "../../../auth/permissions";
import { makeDish, makeOrder } from "../../../test/fixtures";
import { mockApi, type Routes } from "../../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../../test/render";
import type { Order } from "../../../types/order";
import AdminOrderDetail from "./AdminOrderDetail";

function renderDetail(order: Order, routes: Routes = {}, auth = fakeAuth({ permissions: StaffOrderPermissions })) {
  const api = mockApi({
    [`GET /orders/get/${order.id}`]: { body: order },
    "GET /dishes/get-all": { body: [makeDish()] },
    ...routes,
  });
  const result = renderWithProviders(<AdminOrderDetail />, {
    route: `/admin/orders/${order.id}`,
    path: "/admin/orders/:id",
    auth,
  });
  return { ...result, api };
}

function actionButtons(): string[] {
  return screen
    .queryAllByRole("button")
    .map((b) => b.textContent ?? "")
    .filter((t) => ["Confirm", "Reject", "Cancel order", "Start preparing", "Mark as sent"].includes(t));
}

describe("AdminOrderDetail", () => {
  it("shows the order with the customer and the allowed next statuses", async () => {
    renderDetail(makeOrder({ status: "Placed" }));

    expect(await screen.findByText("customer-1")).toBeInTheDocument();
    expect(actionButtons()).toEqual(["Confirm", "Reject", "Cancel order"]);
  });

  it("offers only the transitions the backend allows", async () => {
    renderDetail(makeOrder({ status: "Preparing" }));

    await screen.findByText("customer-1");
    expect(actionButtons()).toEqual(["Mark as sent", "Cancel order"]);
  });

  it("explains that a final status cannot change", async () => {
    renderDetail(makeOrder({ status: "Sent" }));

    expect(await screen.findByText("This order is sent; its status can no longer change.")).toBeInTheDocument();
  });

  it("changes the status at once for a non-final step, sending the version", async () => {
    const order = makeOrder({ status: "Placed", version: 5 });
    const { user, api } = renderDetail(order, { "PUT /orders/change-status": { status: 204 } });

    await user.click(await screen.findByRole("button", { name: "Confirm" }));

    expect(await screen.findByText("The order is now confirmed.")).toBeInTheDocument();
    expect(api.calls("/orders/change-status")[0].body).toEqual({
      orderId: order.id,
      newOrderStatus: "Confirmed",
      expectedVersion: 5,
    });
  });

  it("asks before a final status and does nothing when cancelled", async () => {
    const { user, api } = renderDetail(makeOrder({ status: "Placed" }));

    await user.click(await screen.findByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("dialog", { name: "Reject?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(api.calls("/orders/change-status")).toHaveLength(0);
  });

  it("applies a final status after confirmation", async () => {
    const { user, api } = renderDetail(makeOrder({ status: "Placed" }), { "PUT /orders/change-status": { status: 204 } });

    await user.click(await screen.findByRole("button", { name: "Reject" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("The order is now rejected.")).toBeInTheDocument();
    expect(api.calls("/orders/change-status")[0].body).toMatchObject({ newOrderStatus: "Rejected" });
  });

  it("shows a refused change", async () => {
    const { user } = renderDetail(makeOrder({ status: "Placed" }), {
      "PUT /orders/change-status": { status: 409, body: { detail: "The order changed meanwhile" } },
    });

    await user.click(await screen.findByRole("button", { name: "Confirm" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The order changed meanwhile");
  });

  it("flags a customer's cancellation request", async () => {
    renderDetail(makeOrder({ status: "Confirmed", cancelRequested: true }));

    expect(await screen.findByText("The customer asked for this order to be cancelled.")).toBeInTheDocument();
  });

  it("hides the status actions without the change-status permission", async () => {
    renderDetail(makeOrder({ status: "Placed" }), {}, fakeAuth({ permissions: [Permissions.GetOrderById] }));

    await screen.findByText("customer-1");
    expect(actionButtons()).toEqual([]);
  });

  it("shows a failure to load the order", async () => {
    const order = makeOrder();
    renderDetail(order, { [`GET /orders/get/${order.id}`]: { status: 404, body: { detail: "Order not found" } } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the order");
  });
});
