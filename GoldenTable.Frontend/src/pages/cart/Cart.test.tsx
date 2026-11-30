import { screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Permissions } from "../../auth/permissions";
import { address, makeDish, makeOrder } from "../../test/fixtures";
import { mockApi, type RecordedRequest } from "../../test/mockApi";
import { currentPath, fakeAuth, renderWithProviders } from "../../test/render";
import type { Order, OrderItem } from "../../types/order";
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

  describe("placing the same order twice", () => {
    const keyOf = (request: RecordedRequest) => request.headers.get("Idempotency-Key");
    const storedKey = () => localStorage.getItem("goldentable-order-key");
    const placedOrder = (overrides: Partial<Order> = {}) =>
      makeOrder({ id: "placed-order", items: cartItems, address, version: 3, ...overrides });
    const alreadyPlaced = (order: Order) => ({
      status: 422,
      body: { title: "OrderErrors.AlreadyPlaced", detail: "Already placed", order },
    });

    async function placeOrder(user: ReturnType<typeof renderCart>["user"]) {
      await screen.findByRole("button", { name: "Place order" });
      await fillAddress(user);
      await user.click(screen.getByRole("button", { name: "Place order" }));
    }

    it("sends the cart's key and forgets it once the order is placed", async () => {
      const api = mockApi({
        "GET /dishes/get-all": { body: [pizza] },
        "POST /orders/create": { body: makeOrder({ id: "new-order" }) },
      });
      const { user } = renderCart();

      await placeOrder(user);

      await screen.findByText("Order page");
      expect(keyOf(api.calls("/orders/create")[0])).toMatch(/^[0-9a-f-]{36}$/);
      expect(storedKey()).toBeNull();
    });

    it("sends the same key again when the first try got no answer", async () => {
      let tries = 0;
      const api = mockApi({
        "GET /dishes/get-all": { body: [pizza] },
        "POST /orders/create": () => (++tries === 1 ? { networkError: true } : { body: makeOrder({ id: "new-order" }) }),
      });
      const { user } = renderCart();
      await placeOrder(user);
      expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server");

      await user.click(screen.getByRole("button", { name: "Place order" }));

      await screen.findByText("Order page");
      const [first, second] = api.calls("/orders/create");
      expect(keyOf(first)).not.toBeNull();
      expect(keyOf(second)).toBe(keyOf(first));
    });

    it("adds the changed items to the order the key already placed", async () => {
      const placed = placedOrder({ items: [{ dishId: "pizza", sizeName: null, quantity: 1 }] });
      const api = mockApi({
        "GET /dishes/get-all": { body: [pizza] },
        "POST /orders/create": alreadyPlaced(placed),
        "PUT /orders/modify-items": { status: 204 },
        "GET /orders/my-orders/placed-order": { body: { ...placed, items: cartItems, version: 4 } },
      });
      const { user } = renderCart();

      await placeOrder(user);

      expect(await screen.findByText("Order page")).toBeInTheDocument();
      expect(currentPath()).toBe("/orders/placed-order");
      expect(api.calls("/orders/modify-items")[0].body).toEqual({
        orderId: "placed-order",
        items: cartItems,
        expectedVersion: 3,
      });
      expect(api.calls("/orders/update-address")).toHaveLength(0);
      expect(api.calls("/orders/create")).toHaveLength(1);
      expect(JSON.parse(localStorage.getItem("goldentable-cart")!)).toEqual([]);
    });

    it("updates only the address when only the address changed", async () => {
      const placed = placedOrder({ address: { ...address, street: "Old Street" } });
      const api = mockApi({
        "GET /dishes/get-all": { body: [pizza] },
        "POST /orders/create": alreadyPlaced(placed),
        "PUT /orders/update-address": { status: 204 },
        "GET /orders/my-orders/placed-order": { body: { ...placed, address, version: 4 } },
      });
      const { user } = renderCart();

      await placeOrder(user);

      await screen.findByText("Order page");
      expect(api.calls("/orders/update-address")[0].body).toEqual({
        orderId: "placed-order",
        address,
        expectedVersion: 3,
      });
      expect(api.calls("/orders/modify-items")).toHaveLength(0);
    });

    it("updates the address from the version the item change produced", async () => {
      const placed = placedOrder({
        items: [{ dishId: "pizza", sizeName: null, quantity: 1 }],
        address: { ...address, street: "Old Street" },
      });
      const api = mockApi({
        "GET /dishes/get-all": { body: [pizza] },
        "POST /orders/create": alreadyPlaced(placed),
        "PUT /orders/modify-items": { status: 204 },
        "PUT /orders/update-address": { status: 204 },
        "GET /orders/my-orders/placed-order": { body: { ...placed, items: cartItems, address, version: 5 } },
      });
      const { user } = renderCart();

      await placeOrder(user);

      await screen.findByText("Order page");
      expect(api.calls("/orders/modify-items")[0].body).toMatchObject({ expectedVersion: 3 });
      expect(api.calls("/orders/update-address")[0].body).toMatchObject({ expectedVersion: 4 });
    });

    it("keeps the cart and the key when the changes can't be applied, so the next try finishes the job", async () => {
      const placed = placedOrder({ items: [{ dishId: "pizza", sizeName: null, quantity: 1 }] });
      const api = mockApi({
        "GET /dishes/get-all": { body: [pizza] },
        "POST /orders/create": alreadyPlaced(placed),
        "PUT /orders/modify-items": { status: 409, body: { detail: "The order was changed by someone else." } },
      });
      const { user } = renderCart();

      await placeOrder(user);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Your order #PLACED-O was already placed, but your latest changes could not be added to it",
      );
      expect(screen.getByRole("alert")).toHaveTextContent("The order was changed by someone else.");
      expect(storedKey()).toBe(keyOf(api.calls("/orders/create")[0]));
      expect(JSON.parse(localStorage.getItem("goldentable-cart")!)).toEqual(cartItems);
    });

    it("starts a new order when the one the key placed can no longer change", async () => {
      let tries = 0;
      const api = mockApi({
        "GET /dishes/get-all": { body: [pizza] },
        "POST /orders/create": () =>
          ++tries === 1
            ? alreadyPlaced(placedOrder({ status: "Sent", items: [{ dishId: "pizza", sizeName: null, quantity: 1 }] }))
            : { body: makeOrder({ id: "new-order" }) },
      });
      const { user } = renderCart();
      await placeOrder(user);
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Your order #PLACED-O was already placed and is now sent",
      );
      expect(api.calls("/orders/modify-items")).toHaveLength(0);

      await user.click(screen.getByRole("button", { name: "Place order" }));

      await screen.findByText("Order page");
      const [first, second] = api.calls("/orders/create");
      expect(keyOf(second)).not.toBe(keyOf(first));
    });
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
