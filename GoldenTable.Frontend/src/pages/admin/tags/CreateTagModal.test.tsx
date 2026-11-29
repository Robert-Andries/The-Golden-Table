import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "../../../test/mockApi";
import { renderWithProviders } from "../../../test/render";
import CreateTagModal from "./CreateTagModal";

function renderModal() {
  const onClose = vi.fn();
  return { ...renderWithProviders(<CreateTagModal isOpen onClose={onClose} />), onClose };
}

describe("CreateTagModal", () => {
  it("refuses a name shorter than 3 characters", async () => {
    const api = mockApi({});
    const { user } = renderModal();

    await user.type(screen.getByLabelText("Name"), "ab");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("The name of the tag must have at least 3 characters!")).toBeInTheDocument();
    expect(api.requests).toHaveLength(0);
  });

  it("creates the tag and closes", async () => {
    const api = mockApi({ "POST /dishes/tags/create": { status: 204 } });
    const { user, onClose } = renderModal();

    await user.type(screen.getByLabelText("Name"), "Spicy");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/dishes/tags/create")[0].body).toEqual({ value: "Spicy" });
  });

  it("shows the server's refusal and keeps the name", async () => {
    mockApi({ "POST /dishes/tags/create": { status: 409, body: { detail: "Tag already exists" } } });
    const { user, onClose } = renderModal();

    await user.type(screen.getByLabelText("Name"), "Spicy");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText(/Tag already exists/)).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Spicy");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("cancels without sending", async () => {
    const api = mockApi({});
    const { user, onClose } = renderModal();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalled();
    expect(api.requests).toHaveLength(0);
  });
});
