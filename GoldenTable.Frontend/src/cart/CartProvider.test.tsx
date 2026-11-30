import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CartProvider } from "./CartProvider";
import { getOrderKey } from "./orderKey";
import { useCart } from "./useCart";

const STORAGE_KEY = "goldentable-cart";

function CartView() {
  const { items, count, addItem, clear } = useCart();
  return (
    <div>
      <p data-testid="count">{count}</p>
      <p data-testid="items">{JSON.stringify(items)}</p>
      <button onClick={() => addItem({ dishId: "pizza", sizeName: null, quantity: 2 })}>Add pizza</button>
      <button onClick={() => addItem({ dishId: "pizza", sizeName: "Large", quantity: 1 })}>Add large pizza</button>
      <button onClick={clear}>Clear</button>
    </div>
  );
}

function renderCart() {
  render(
    <CartProvider>
      <CartView />
    </CartProvider>,
  );
  return userEvent.setup();
}

describe("CartProvider", () => {
  it("starts empty", () => {
    renderCart();

    expect(screen.getByTestId("count")).toHaveTextContent("0");
  });

  it("merges the same dish and size into one line and counts units", async () => {
    const user = renderCart();

    await user.click(screen.getByRole("button", { name: "Add pizza" }));
    await user.click(screen.getByRole("button", { name: "Add pizza" }));
    await user.click(screen.getByRole("button", { name: "Add large pizza" }));

    expect(JSON.parse(screen.getByTestId("items").textContent!)).toEqual([
      { dishId: "pizza", sizeName: null, quantity: 4 },
      { dishId: "pizza", sizeName: "Large", quantity: 1 },
    ]);
    expect(screen.getByTestId("count")).toHaveTextContent("5");
  });

  it("keeps the cart in local storage across reloads", async () => {
    const user = renderCart();
    await user.click(screen.getByRole("button", { name: "Add pizza" }));

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([{ dishId: "pizza", sizeName: null, quantity: 2 }]);
  });

  it("restores a stored cart, dropping malformed entries", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ dishId: "soup", sizeName: null, quantity: 1 }, { dishId: 5 }, "junk"]),
    );
    renderCart();

    expect(screen.getByTestId("count")).toHaveTextContent("1");
  });

  it("survives corrupt storage", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");
    renderCart();

    expect(screen.getByTestId("count")).toHaveTextContent("0");
  });

  it("empties the cart", async () => {
    const user = renderCart();
    await user.click(screen.getByRole("button", { name: "Add pizza" }));
    await user.click(screen.getByRole("button", { name: "Clear" }));

    expect(screen.getByTestId("count")).toHaveTextContent("0");
  });

  it("forgets the checkout key when the cart is emptied", async () => {
    const user = renderCart();
    await user.click(screen.getByRole("button", { name: "Add pizza" }));
    getOrderKey();

    await user.click(screen.getByRole("button", { name: "Clear" }));

    expect(localStorage.getItem("goldentable-order-key")).toBeNull();
  });

  it("keeps the checkout key while the cart still has items", async () => {
    const user = renderCart();
    await user.click(screen.getByRole("button", { name: "Add pizza" }));
    const key = getOrderKey();

    await user.click(screen.getByRole("button", { name: "Add large pizza" }));

    expect(localStorage.getItem("goldentable-order-key")).toBe(key);
  });

  it("refuses to be used outside the provider", () => {
    const consoleError = console.error;
    console.error = () => {};
    expect(() => render(<CartView />)).toThrow("useCart must be used inside <CartProvider>");
    console.error = consoleError;
  });
});
