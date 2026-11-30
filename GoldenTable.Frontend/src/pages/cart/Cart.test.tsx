import { screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Permissions } from "../../auth/permissions";
import { address, makeDish, makeOrder } from "../../test/fixtures";
import { mockApi } from "../../test/mockApi";
import { currentPath, fakeAuth, renderWithProviders } from "../../test/render";
import type { OrderItem } from "../../types/order";
import Cart from "./Cart";

const pizza = makeDish({ id: "pizza", name: "Pizza" });
const cartItems: OrderItem[] = [{ dishId: "pizza", sizeName: null, quantity: 2 }];
const customer = fakeAuth({ permissions: [Permissions.CreateOrder, Permissions.ViewOwnOrders] });

function renderCart(options: { cart?: OrderItem[]; auth?: ReturnType<typeof fakeAuth> } = {}) {
  return renderWithProviders(null, {
    route: "/cart",
    cart: options.cart ?? cartItems,
    auth: options.auth ?? customer,
    routes: (
      <>
        <Route path="/cart" element={<Cart />} />
        <Route path="/orders/:id" element={<p>Order page</p>} />
      </>
    ),
  });
}

async function fillAddress(user: ReturnType<typeof renderCart>["user"]) {
  await user.type(screen.getByLabelText("County"), address.county);
  await user.type(screen.getByLabelText("City"), address.city);
  await user.type(screen.getByLabelText("Street"), address.street);
  await user.type(screen.getByLabelText("Street number"), address.streetNumber);
  await user.type(screen.getByLabelText("Zip code"), address.zipCode);
}

describe("Cart", () => {
  it("says when the cart is empty", async () => {
    mockApi({ "GET /dishes/get-all": { body: [pizza] } });
    renderCart({ cart: [] });

    expect(await screen.findByText("Your cart is empty.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/shop");
  });

  it("asks a guest to connect before ordering", async () => {
    mockApi({ "GET /dishes/get-all": { body: [pizza] } });
    const guest = fakeAuth();
    const { user } = renderCart({ auth: guest });

    expect(await screen.findByText("Connect to your account to place the order.")).toBeInTheDocument();
    expect(screen.queryByLabelText("City")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(guest.login).toHaveBeenCalled();
  });

  it("tells an account without the permission that it cannot order", async () => {
    mockApi({ "GET /dishes/get-all": { body: [pizza] } });
    renderCart({ auth: fakeAuth({ permissions: [] }) });

    expect(await screen.findByText("Your account is not allowed to place orders.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Place order" })).not.toBeInTheDocument();
  });

  it("validates the address before sending anything", async () => {
    const api = mockApi({ "GET /dishes/get-all": { body: [pizza] } });
    const { user } = renderCart();

    await user.click(await screen.findByRole("button", { name: "Place order" }));

    expect(screen.getByRole("alert")).toHaveTextContent("County is required.");
    expect(api.calls("/orders/create")).toHaveLength(0);
  });

  it("places the order, empties the cart and opens the new order", async () => {
    const api = mockApi({
      "GET /dishes/get-all": { body: [pizza] },
      "POST /orders/create": { body: makeOrder({ id: "new-order" }) },
    });
    const { user } = renderCart();
    await screen.findByRole("button", { name: "Place order" });

    await fillAddress(user);
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByText("Order page")).toBeInTheDocument();
    expect(currentPath()).toBe("/orders/new-order");
    expect(api.calls("/orders/create")[0].body).toEqual({ items: cartItems, address });
    expect(JSON.parse(localStorage.getItem("goldentable-cart")!)).toEqual([]);
  });

  it("blocks a second submit while the order is being placed", async () => {
    const api = mockApi({
      "GET /dishes/get-all": { body: [pizza] },
      "POST /orders/create": { body: makeOrder(), delayMs: 50 },
    });
    const { user } = renderCart();
    await screen.findByRole("button", { name: "Place order" });
    await fillAddress(user);

    await user.click(screen.getByRole("button", { name: "Place order" }));
    const pending = screen.getByRole("button", { name: "Placing order..." });
    expect(pending).toBeDisabled();
    await user.click(pending);

    await screen.findByText("Order page");
    expect(api.calls("/orders/create")).toHaveLength(1);
  });

  it("keeps the cart and shows the error when the order is rejected", async () => {
    mockApi({
      "GET /dishes/get-all": { body: [pizza] },
      "POST /orders/create": { status: 400, body: { detail: "Dish is no longer available" } },
    });
    const { user } = renderCart();
    await screen.findByRole("button", { name: "Place order" });
    await fillAddress(user);

    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Dish is no longer available");
    expect(JSON.parse(localStorage.getItem("goldentable-cart")!)).toEqual(cartItems);
  });

  it("empties the cart on request", async () => {
    mockApi({ "GET /dishes/get-all": { body: [pizza] } });
    const { user } = renderCart();

    await user.click(await screen.findByRole("button", { name: "Empty cart" }));

    expect(screen.getByText("Your cart is empty.")).toBeInTheDocument();
  });

  it("shows a failure to load the dishes", async () => {
    mockApi({ "GET /dishes/get-all": { status: 404, body: { detail: "Not found" } } });
    renderCart();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the dishes in your cart");
  });
});
