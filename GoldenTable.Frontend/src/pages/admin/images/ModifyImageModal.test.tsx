import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeImage } from "../../../test/fixtures";
import { mockApi, type Routes } from "../../../test/mockApi";
import { renderWithProviders } from "../../../test/render";
import ModifyImageModal from "./ModifyImageModal";

function renderModal(routes: Routes) {
  const api = mockApi({ "GET /images/get/image-1": { body: makeImage() }, ...routes });
  const onClose = vi.fn();
  const result = renderWithProviders(<ModifyImageModal isOpen onClose={onClose} imageId="image-1" />);
  return { ...result, api, onClose };
}

describe("ModifyImageModal", () => {
  it("loads the image and fills the form", async () => {
    renderModal({ "GET /images/get/image-1": { body: makeImage(), delayMs: 20 } });

    expect(screen.getByText("Loading image...")).toBeInTheDocument();
    expect(await screen.findByLabelText("Name")).toHaveValue("Pizza");
    expect(screen.getByLabelText("Uri")).toHaveValue("https://images.test/pizza.png");
  });

  it("saves the changes and closes", async () => {
    const { user, api, onClose } = renderModal({ "PUT /images/edit/image-1": { status: 204 } });

    await user.clear(await screen.findByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Big pizza");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/images/edit/image-1")[0].body).toEqual({
      name: "Big pizza",
      description: "A pizza fresh from the oven",
      uri: "https://images.test/pizza.png",
    });
  });

  it("refuses an invalid URI", async () => {
    const { user, api } = renderModal({});

    await user.clear(await screen.findByLabelText("Uri"));
    await user.type(screen.getByLabelText("Uri"), "not a uri");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("The uri is invalid.")).toBeInTheDocument();
    expect(api.calls("/images/edit/image-1")).toHaveLength(0);
  });

  it("shows the server's refusal", async () => {
    const { user, onClose } = renderModal({ "PUT /images/edit/image-1": { status: 403, body: { detail: "Forbidden" } } });

    await user.click(await screen.findByRole("button", { name: "Submit" }));

    expect(await screen.findByText(/Forbidden/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows a failure to load the image", async () => {
    renderModal({ "GET /images/get/image-1": { status: 404, body: { detail: "Image not found" } } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the image");
  });
});
