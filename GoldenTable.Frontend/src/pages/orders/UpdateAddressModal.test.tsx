import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { address, makeOrder } from "../../test/fixtures";
import { mockApi } from "../../test/mockApi";
import { renderWithProviders } from "../../test/render";
import UpdateAddressModal from "./UpdateAddressModal";

const order = makeOrder({ version: 4 });

function renderModal() {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const result = renderWithProviders(<UpdateAddressModal order={order} onClose={onClose} onSaved={onSaved} />);
  return { ...result, onClose, onSaved };
}

describe("UpdateAddressModal", () => {
  it("starts from the current address", () => {
    renderModal();

    expect(screen.getByLabelText("City")).toHaveValue(address.city);
  });

  it("sends the new address with the version the form was opened on", async () => {
    const api = mockApi({ "PUT /orders/update-address": { status: 204 } });
    const { user, onClose, onSaved } = renderModal();

    await user.clear(screen.getByLabelText("City"));
    await user.type(screen.getByLabelText("City"), "Turda");
    await user.click(screen.getByRole("button", { name: "Save address" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/orders/update-address")[0].body).toEqual({
      orderId: order.id,
      address: { ...address, city: "Turda" },
      expectedVersion: 4,
    });
    expect(onSaved).toHaveBeenCalledWith("The delivery address was updated.");
  });

  it("refuses an unchanged address", async () => {
    const api = mockApi({});
    const { user } = renderModal();

    await user.click(screen.getByRole("button", { name: "Save address" }));

    expect(screen.getByRole("alert")).toHaveTextContent("The new address is the same as the current one.");
    expect(api.requests).toHaveLength(0);
  });

  it("refuses a missing field", async () => {
    mockApi({});
    const { user } = renderModal();

    await user.clear(screen.getByLabelText("Zip code"));
    await user.click(screen.getByRole("button", { name: "Save address" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Zip code is required.");
  });

  it("shows a rejected change and stays open", async () => {
    mockApi({ "PUT /orders/update-address": { status: 409, body: { detail: "The order was already sent" } } });
    const { user, onClose } = renderModal();

    await user.clear(screen.getByLabelText("City"));
    await user.type(screen.getByLabelText("City"), "Turda");
    await user.click(screen.getByRole("button", { name: "Save address" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The order was already sent");
    expect(onClose).not.toHaveBeenCalled();
  });
});
