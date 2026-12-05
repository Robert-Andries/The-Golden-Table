import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Permissions } from "../../auth/permissions";
import { makeDish } from "../../test/fixtures";
import { fakeAuth, renderWithProviders } from "../../test/render";
import AddToCart from "./AddToCart";

const dish = makeDish({ sizes: [{ name: "Large", priceAdded: 10, weight: 500 }] });

function storedCart() {
  return JSON.parse(localStorage.getItem("goldentable-cart") ?? "[]");
}

describe("AddToCart", () => {
  it("lets a guest add the dish, priced by size and quantity", async () => {
    const { user } = renderWithProviders(<AddToCart dish={dish} />);
    expect(screen.getByText("30.00 RON")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Size"), "Large");
    await user.clear(screen.getByLabelText("Quantity"));
    await user.type(screen.getByLabelText("Quantity"), "2");
    expect(screen.getByText("80.00 RON")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add to cart" }));

    expect(storedCart()).toEqual([{ dishId: "dish-1", sizeName: "Large", quantity: 2 }]);
    expect(screen.getByRole("status")).toHaveTextContent("Added to your cart.");
    expect(screen.getByRole("link", { name: "View cart" })).toHaveAttribute("href", "/cart");
  });

  it("hides the size choice for a dish with a single size", () => {
    renderWithProviders(<AddToCart dish={makeDish()} />);

    expect(screen.queryByLabelText("Size")).not.toBeInTheDocument();
  });

  it("shows a discounted size and applies its price adjustment", async () => {
    const smallDish = makeDish({ sizes: [{ name: "Small", priceAdded: -3.5, weight: 180 }] });
    const { user } = renderWithProviders(<AddToCart dish={smallDish} />);

    await user.selectOptions(screen.getByLabelText("Size"), screen.getByRole("option", { name: "Small (-3.5)" }));

    expect(screen.getByText("26.50 RON")).toBeInTheDocument();
  });

  it("blocks an invalid quantity", async () => {
    const { user } = renderWithProviders(<AddToCart dish={dish} />);

    await user.clear(screen.getByLabelText("Quantity"));

    expect(screen.getByRole("button", { name: "Add to cart" })).toBeDisabled();
  });

  it("hides the confirmation after a few seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user } = renderWithProviders(<AddToCart dish={dish} />);
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(screen.getByRole("status")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(3000));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("renders nothing for a signed-in account that may not order", () => {
    const { container } = renderWithProviders(<AddToCart dish={dish} />, { auth: fakeAuth({ permissions: [] }) });

    expect(container.querySelector("button")).toBeNull();
  });

  it("is available to a customer", () => {
    renderWithProviders(<AddToCart dish={dish} />, { auth: fakeAuth({ permissions: [Permissions.CreateOrder] }) });

    expect(screen.getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
  });
});
