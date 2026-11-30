import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { makeDish } from "../../test/fixtures";
import type { OrderItem } from "../../types/order";
import OrderItemsEditor from "./OrderItemsEditor";

const pizza = makeDish({ id: "pizza", name: "Pizza", sizes: [{ name: "Large", priceAdded: 10, weight: 500 }] });
const soup = makeDish({ id: "soup", name: "Soup", basePriceAmount: 15 });
const euroDish = makeDish({ id: "euro", name: "Steak", basePriceCurrency: "EUR" });

/** Holds the items in state, the way the pages using the editor do. */
function Harness({ initial, dishes = [pizza, soup], onChange = vi.fn(), disabled }: {
  initial: OrderItem[];
  dishes?: typeof pizza[];
  onChange?: (items: OrderItem[]) => void;
  disabled?: boolean;
}) {
  const [items, setItems] = useState(initial);
  return (
    <OrderItemsEditor
      items={items}
      dishes={dishes}
      disabled={disabled}
      onChange={(next) => {
        onChange(next);
        setItems(next);
      }}
    />
  );
}

describe("OrderItemsEditor", () => {
  it("says when nothing is selected", () => {
    render(<Harness initial={[]} />);

    expect(screen.getByText("No dishes selected yet.")).toBeInTheDocument();
    expect(screen.queryByText("Estimated total:")).not.toBeInTheDocument();
  });

  it("adds a dish, then increases its quantity when added again", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={[]} onChange={onChange} />);
    const addButton = screen.getByRole("button", { name: "Add dish" });
    expect(addButton).toBeDisabled();

    await user.selectOptions(screen.getByLabelText("Dish to add"), "soup");
    await user.click(addButton);
    await user.selectOptions(screen.getByLabelText("Dish to add"), "soup");
    await user.click(addButton);

    expect(onChange).toHaveBeenLastCalledWith([{ dishId: "soup", sizeName: null, quantity: 2 }]);
    expect(screen.getByLabelText("Quantity")).toHaveValue(2);
  });

  it("changes size and quantity and updates the prices", async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ dishId: "pizza", sizeName: null, quantity: 1 }]} />);

    await user.selectOptions(screen.getByLabelText("Size"), "Large");
    await user.clear(screen.getByLabelText("Quantity"));
    await user.type(screen.getByLabelText("Quantity"), "3");

    expect(screen.getAllByText("120.00 RON")).toHaveLength(2); // line price and estimated total
  });

  it("removes an item", async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ dishId: "soup", sizeName: null, quantity: 1 }]} />);

    await user.click(screen.getByRole("button", { name: "Remove Soup" }));

    expect(screen.getByText("No dishes selected yet.")).toBeInTheDocument();
  });

  it("cannot estimate a total over different currencies or unknown dishes", () => {
    const { rerender } = render(
      <OrderItemsEditor
        items={[{ dishId: "pizza", sizeName: null, quantity: 1 }, { dishId: "euro", sizeName: null, quantity: 1 }]}
        dishes={[pizza, euroDish]}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText("cannot be estimated")).toBeInTheDocument();

    rerender(<OrderItemsEditor items={[{ dishId: "gone", sizeName: null, quantity: 1 }]} dishes={[pizza]} onChange={vi.fn()} />);
    expect(screen.getByText("Unavailable dish")).toBeInTheDocument();
    expect(screen.getByText("cannot be estimated")).toBeInTheDocument();
  });

  it("locks every control while disabled", () => {
    render(<Harness initial={[{ dishId: "pizza", sizeName: null, quantity: 1 }]} disabled />);

    expect(screen.getByLabelText("Size")).toBeDisabled();
    expect(screen.getByLabelText("Quantity")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove Pizza" })).toBeDisabled();
    expect(screen.getByLabelText("Dish to add")).toBeDisabled();
  });
});
