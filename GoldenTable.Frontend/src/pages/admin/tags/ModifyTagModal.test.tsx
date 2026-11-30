import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Permissions, TagPermissions } from "../../../auth/permissions";
import { makeTag } from "../../../test/fixtures";
import { mockApi, type Routes } from "../../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../../test/render";
import ModifyTagModal from "./ModifyTagModal";

const tag = makeTag({ id: "tag-1", value: "Italian" });

function renderModal(routes: Routes = {}, auth = fakeAuth({ permissions: TagPermissions })) {
  const api = mockApi(routes);
  const onClose = vi.fn();
  return { ...renderWithProviders(<ModifyTagModal tag={tag} isOpen onClose={onClose} />, { auth }), api, onClose };
}

describe("ModifyTagModal", () => {
  it("starts from the tag's value", () => {
    renderModal();

    expect(screen.getByLabelText("Name")).toHaveValue("Italian");
  });

  it("renames the tag and closes", async () => {
    const { user, api, onClose } = renderModal({ "PUT /dishes/tags/edit/tag-1": { status: 204 } });

    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Tuscan");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/dishes/tags/edit/tag-1")[0].body).toEqual({ value: "Tuscan" });
  });

  it("shows a refused rename", async () => {
    const { user } = renderModal({ "PUT /dishes/tags/edit/tag-1": { status: 409, body: { detail: "Name taken" } } });

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText(/Name taken/)).toBeInTheDocument();
  });

  it("deletes the tag after confirmation", async () => {
    const { user, api, onClose } = renderModal({ "DELETE /dishes/tags/delete/tag-1": { status: 204 } });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Are you sure you want to delete this tag?" });
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.calls("/dishes/tags/delete/tag-1", "DELETE")).toHaveLength(1);
  });

  it("keeps the confirmation open with the error when the delete fails", async () => {
    const { user, onClose } = renderModal({
      "DELETE /dishes/tags/delete/tag-1": { status: 409, body: { detail: "The tag is used by a dish" } },
    });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Are you sure you want to delete this tag?" });
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The tag is used by a dish");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("offers only the actions the user holds the permission for", () => {
    renderModal({}, fakeAuth({ permissions: [Permissions.EditTag] }));

    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeInTheDocument();
  });
});
