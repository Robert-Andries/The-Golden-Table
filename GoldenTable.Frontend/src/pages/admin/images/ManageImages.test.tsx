import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ImagePermissions } from "../../../auth/permissions";
import { makeImage } from "../../../test/fixtures";
import { mockApi, type Routes } from "../../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../../test/render";
import ManageImages from "./ManageImages";

const auth = fakeAuth({ permissions: ImagePermissions });

function renderPage(routes: Routes) {
  const api = mockApi(routes);
  return { ...renderWithProviders(<ManageImages />, { auth }), api };
}

describe("ManageImages", () => {
  it("lists the images", async () => {
    renderPage({ "GET /images/get-all": { body: [makeImage()], delayMs: 20 } });

    expect(screen.getByText("Fetching images...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Pizza" })).toBeInTheDocument();
  });

  it("keeps the add action usable when there are no images", async () => {
    const { user } = renderPage({ "GET /images/get-all": { body: [] } });

    expect(await screen.findByText("No images yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add image" }));
    expect(screen.getByRole("dialog", { name: "Add Image" })).toBeInTheDocument();
  });

  it("deletes an image after confirmation and refreshes the list", async () => {
    let deleted = false;
    const { user, api } = renderPage({
      "GET /images/get-all": () => ({ body: deleted ? [] : [makeImage()] }),
      "DELETE /images/delete/image-1": () => {
        deleted = true;
        return { status: 204 };
      },
    });

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("No images yet.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.calls("/images/delete/image-1", "DELETE")).toHaveLength(1);
  });

  it("keeps the dialog open with the error when the delete fails", async () => {
    const { user } = renderPage({
      "GET /images/get-all": { body: [makeImage()] },
      "DELETE /images/delete/image-1": { status: 409, body: { detail: "The image is used by a dish" } },
    });

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));

    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The image is used by a dish");
  });

  it("blocks a second delete while the first is running", async () => {
    const { user, api } = renderPage({
      "GET /images/get-all": { body: [makeImage()] },
      "DELETE /images/delete/image-1": { status: 204, delayMs: 50 },
    });

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));
    const working = within(screen.getByRole("dialog")).getByRole("button", { name: "Working..." });
    expect(working).toBeDisabled();
    await user.click(working);

    await screen.findByRole("heading", { name: "Pizza" });
    expect(api.calls("/images/delete/image-1", "DELETE")).toHaveLength(1);
  });

  it("opens the modify dialog for an image", async () => {
    const { user } = renderPage({
      "GET /images/get-all": { body: [makeImage()] },
      "GET /images/get/image-1": { body: makeImage() },
    });

    await user.click(await screen.findByRole("button", { name: "Modify" }));

    expect(await screen.findByRole("dialog", { name: "Modify Image" })).toBeInTheDocument();
  });

  it("shows a failure to load the images, keeping the add action", async () => {
    renderPage({ "GET /images/get-all": { status: 404, body: { detail: "Not found" } } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the images");
    expect(screen.getByRole("button", { name: "Add image" })).toBeInTheDocument();
  });
});
