import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeDish, makeOrder } from "../../test/fixtures";
import OrderSummary from "./OrderSummary";

const dish = makeDish({ sizes: [{ name: "Large", priceAdded: 10, weight: 500 }] });

describe("OrderSummary", () => {
  it("lists every item with its size, quantity and current price", () => {
    const order = makeOrder({
      items: [
        { dishId: "dish-1", sizeName: null, quantity: 2 },
        { dishId: "dish-1", sizeName: "Large", quantity: 1 },
      ],
    });
    render(<OrderSummary order={order} dishes={[dish]} />);

    const rows = within(screen.getAllByRole("rowgroup")[1]).getAllByRole("row");
    expect(rows[0]).toHaveTextContent("Pizza MargheritaStandard260.00 RON");
    expect(rows[1]).toHaveTextContent("Pizza MargheritaLarge140.00 RON");
    expect(screen.getByText("Total charged").closest("tr")).toHaveTextContent("60.00 RON");
  });

  it("keeps the original name and price after catalog deletion", () => {
    const order = makeOrder({
      items: [{ dishId: "gone", dishName: "Soup", unitPrice: 12, sizeName: null, quantity: 2 }],
    });
    render(<OrderSummary order={order} dishes={[]} />);
    expect(screen.getByText("Soup").closest("tr")).toHaveTextContent("24.00 RON");
  });

  it("marks a dish that no longer exists", () => {
    render(<OrderSummary order={makeOrder()} dishes={[]} />);

    expect(screen.getByText("Unavailable dish")).toBeInTheDocument();
  });

  it("shows the status, the cancellation flag and the delivery address", () => {
    render(<OrderSummary order={makeOrder({ status: "Confirmed", cancelRequested: true })} dishes={[dish]} />);

    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByText("Cancellation requested")).toBeInTheDocument();
    expect(screen.getByText("Main Street 10")).toBeInTheDocument();
    expect(screen.getByText("400000")).toBeInTheDocument();
  });

  it("hides the cancellation flag once the order is cancelled", () => {
    render(<OrderSummary order={makeOrder({ status: "Cancelled", cancelRequested: true })} dishes={[dish]} />);

    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByText("Cancellation requested")).not.toBeInTheDocument();
  });

  it("shows the customer only to staff", () => {
    const { rerender } = render(<OrderSummary order={makeOrder()} dishes={[dish]} />);
    expect(screen.queryByText("Customer id")).not.toBeInTheDocument();

    rerender(<OrderSummary order={makeOrder()} dishes={[dish]} showCustomer />);
    expect(screen.getByText("customer-1")).toBeInTheDocument();
  });
});
