import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import queryClient from "../../../communication/common/queryClient";
import { mockApi } from "../../../test/mockApi";
import { renderWithProviders } from "../../../test/render";
import AddImageModal from "./AddImageModal";

function renderModal() {
  const onClose = vi.fn();
  const result = renderWithProviders(<AddImageModal isOpen onClose={onClose} />);
  return { ...result, onClose };
}

async function fill(user: ReturnType<typeof renderModal>["user"], uri = "https://images.test/new.png") {
  await user.type(screen.getByLabelText("Name"), "Lasagna");
  await user.type(screen.getByLabelText("Description"), "Freshly baked lasagna");
  await user.type(screen.getByLabelText("Uri"), uri);
}

describe("AddImageModal", () => {
  it("renders nothing while closed", () => {
    renderWithProviders(<AddImageModal isOpen={false} onClose={vi.fn()} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("validates every field before sending", async () => {
    const api = mockApi({});
    const { user } = renderModal();

    await user.type(screen.getByLabelText("Uri"), "nope");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("The name should have at least 3 characters.")).toBeInTheDocument();
    expect(screen.getByText("The description should have at least 10 characters.")).toBeInTheDocument();
    expect(screen.getByText("The uri is invalid.")).toBeInTheDocument();
    expect(api.requests).toHaveLength(0);
  });

  it("creates the image, refreshes the catalog and closes", async () => {
    const api = mockApi({ "POST /images/create": { status: 204 } });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { user, onClose } = renderModal();

    await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/images/create")[0].body).toEqual({
      name: "Lasagna",
      description: "Freshly baked lasagna",
      uri: "https://images.test/new.png",
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["dishes"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["images"] });
  });

  it("stays open and shows the server's refusal", async () => {
    mockApi({ "POST /images/create": { status: 400, body: { detail: "Image already exists" } } });
    const { user, onClose } = renderModal();

    await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText(/Image already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("blocks a second submit while saving", async () => {
    const api = mockApi({ "POST /images/create": { status: 204, delayMs: 50 } });
    const { user, onClose } = renderModal();
    await fill(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByRole("button", { name: "Submitting..." })).toBeDisabled();
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/images/create")).toHaveLength(1);
  });
});
