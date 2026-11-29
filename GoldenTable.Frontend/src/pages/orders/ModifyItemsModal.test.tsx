import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeDish, makeOrder } from "../../test/fixtures";
import { mockApi } from "../../test/mockApi";
import { renderWithProviders } from "../../test/render";
import ModifyItemsModal from "./ModifyItemsModal";

const pizza = makeDish({ id: "dish-1", name: "Pizza" });
const soup = makeDish({ id: "soup", name: "Soup", basePriceAmount: 15 });
const order = makeOrder({ version: 7 });

function renderModal() {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const result = renderWithProviders(
    <ModifyItemsModal order={order} dishes={[pizza, soup]} onClose={onClose} onSaved={onSaved} />,
  );
  return { ...result, onClose, onSaved };
}

describe("ModifyItemsModal", () => {
  it("starts from the order's items", () => {
    renderModal();

    expect(screen.getByRole("heading", { name: "Modify items" })).toBeInTheDocument();
    expect(screen.getByLabelText("Quantity")).toHaveValue(2);
  });

  it("sends the new list with the version the form was opened on", async () => {
    const api = mockApi({ "PUT /orders/modify-items": { status: 204 } });
    const { user, onClose, onSaved } = renderModal();

    await user.selectOptions(screen.getByLabelText("Dish to add"), "soup");
    await user.click(screen.getByRole("button", { name: "Add dish" }));
    await user.click(screen.getByRole("button", { name: "Save items" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/orders/modify-items")[0].body).toEqual({
      orderId: order.id,
      items: [
        { dishId: "dish-1", sizeName: null, quantity: 2 },
        { dishId: "soup", sizeName: null, quantity: 1 },
      ],
      expectedVersion: 7,
    });
    expect(onSaved).toHaveBeenCalledWith("The order items were updated.");
  });

  it("refuses an empty list without calling the API", async () => {
    const api = mockApi({});
    const { user } = renderModal();

    await user.click(screen.getByRole("button", { name: "Remove Pizza" }));
    await user.click(screen.getByRole("button", { name: "Save items" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Add at least one dish.");
    expect(api.requests).toHaveLength(0);
  });

  it("stays open and shows the error when the change is rejected", async () => {
    mockApi({ "PUT /orders/modify-items": { status: 409, body: { detail: "The order changed meanwhile" } } });
    const { user, onClose } = renderModal();

    await user.click(screen.getByRole("button", { name: "Save items" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The order changed meanwhile");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("locks the form while saving", async () => {
    mockApi({ "PUT /orders/modify-items": { status: 204, delayMs: 50 } });
    const { user } = renderModal();

    await user.click(screen.getByRole("button", { name: "Save items" }));

    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});
