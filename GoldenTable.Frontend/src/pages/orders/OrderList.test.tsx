import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish, makeOrder } from "../../test/fixtures";
import { currentPath, renderWithProviders } from "../../test/render";
import OrderList from "./OrderList";

const dish = makeDish();
const older = makeOrder({ id: "older-order-id", createdOnUtc: "2026-11-01T10:00:00Z", totalPriceAmount: 10 });
const newer = makeOrder({
  id: "newer-order-id",
  createdOnUtc: "2026-11-20T10:00:00Z",
  cancelRequested: true,
  items: [{ dishId: "dish-1", sizeName: "Large", quantity: 3 }],
});

describe("OrderList", () => {
  it("lists orders newest first with their items and total", () => {
    renderWithProviders(<OrderList orders={[older, newer]} dishes={[dish]} />);

    const titles = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(titles).toEqual(["Order #NEWER-OR", "Order #OLDER-OR"]);
    expect(screen.getByText("3 × Pizza Margherita (Large)")).toBeInTheDocument();
    expect(screen.getByText("Cancellation requested")).toBeInTheDocument();
    expect(screen.getByText("10.00 RON")).toBeInTheDocument();
  });

  it("opens an order's detail page", async () => {
    const { user } = renderWithProviders(<OrderList orders={[older]} dishes={[dish]} />, {
      route: "/orders",
      path: "/orders",
    });

    await user.click(screen.getByRole("link", { name: /Order #OLDER-OR/ }));

    expect(currentPath()).toBe("/orders/older-order-id");
  });

  it("does not link rows the user may not open", () => {
    renderWithProviders(<OrderList orders={[older]} dishes={[dish]} linkToDetails={false} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Order #OLDER-OR")).toBeInTheDocument();
  });

  it("hides the cancellation flag once the order is cancelled", () => {
    const cancelled = makeOrder({ status: "Cancelled", cancelRequested: true });
    renderWithProviders(<OrderList orders={[cancelled]} dishes={[dish]} />);

    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByText("Cancellation requested")).not.toBeInTheDocument();
  });

  it("shows the customer only when asked", () => {
    renderWithProviders(<OrderList orders={[older]} dishes={[]} showCustomer />);

    expect(screen.getByText("Customer CUSTOMER")).toBeInTheDocument();
    expect(screen.getByText("2 × Unknown dish")).toBeInTheDocument();
  });
});
