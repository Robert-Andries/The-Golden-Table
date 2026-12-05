import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminAreaPermissions, Permissions } from "../../auth/permissions";
import { makeDish } from "../../test/fixtures";
import { mockApi } from "../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../test/render";
import AdminIndex from "./AdminIndex";

const admin = fakeAuth({ permissions: AdminAreaPermissions });

function actionLinks(): string[] {
  return screen
    .getAllByRole("link")
    .map((link) => link.textContent ?? "")
    .filter((text) => text.startsWith("Manage") || text.startsWith("Add"));
}

describe("AdminIndex", () => {
  it("lists the dishes with an edit link each", async () => {
    mockApi({ "GET /dishes/get-all": { body: [makeDish({ tags: ["Italian"] })], delayMs: 20 } });
    renderWithProviders(<AdminIndex />, { auth: admin, route: "/admin", path: "/admin" });

    expect(screen.getByText("Loading dishes, please wait...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Pizza Margherita" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/admin/edit/dish-1");
  });

  it("keeps the create action usable on an empty catalog", async () => {
    mockApi({ "GET /dishes/get-all": { body: [] } });
    renderWithProviders(<AdminIndex />, { auth: admin, route: "/admin", path: "/admin" });

    expect(await screen.findByText("No dishes found!")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a new dish" })).toHaveAttribute("href", "/admin/add");
  });

  it("keeps the actions usable when the dishes fail to load", async () => {
    mockApi({ "GET /dishes/get-all": { status: 404, body: { detail: "Not found" } } });
    renderWithProviders(<AdminIndex />, { auth: admin });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the dishes");
    expect(screen.getByRole("link", { name: "Add a new dish" })).toBeInTheDocument();
  });

  it("shows only the sections the user holds a permission for", async () => {
    mockApi({ "GET /dishes/get-all": { body: [makeDish()] } });
    renderWithProviders(<AdminIndex />, {
      auth: fakeAuth({ permissions: [Permissions.DeleteImage, Permissions.GetAllOrders] }),
    });

    await screen.findByRole("heading", { name: "Pizza Margherita" });
    expect(actionLinks()).toEqual(["Manage Orders", "Manage Images"]);
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("shows the message passed by the previous page", async () => {
    mockApi({ "GET /dishes/get-all": { body: [] } });
    renderWithProviders(<AdminIndex />, { auth: admin, state: { message: "Dish created successfully" } });

    expect(await screen.findByText("Dish created successfully")).toBeInTheDocument();
  });

  it("deletes a dish after confirmation", async () => {
    let deleted = false;
    const api = mockApi({
      "GET /dishes/get-all": () => ({ body: deleted ? [] : [makeDish()] }),
      "DELETE /dishes/delete/dish-1": () => {
        deleted = true;
        return { status: 204 };
      },
    });
    const { user } = renderWithProviders(<AdminIndex />, { auth: admin });

    await user.click(await screen.findByRole("button", { name: "Delete Pizza Margherita" }));
    const dialog = screen.getByRole("dialog", { name: 'Are you sure you want to delete "Pizza Margherita"?' });
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    expect(await screen.findByText('"Pizza Margherita" was deleted')).toBeInTheDocument();
    expect(await screen.findByText("No dishes found!")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.calls("/dishes/delete/dish-1", "DELETE")).toHaveLength(1);
  });

  it("keeps the confirmation open with the error when the delete fails", async () => {
    mockApi({
      "GET /dishes/get-all": { body: [makeDish()] },
      "DELETE /dishes/delete/dish-1": { status: 409, body: { detail: "The dish cannot be deleted" } },
    });
    const { user } = renderWithProviders(<AdminIndex />, { auth: admin });

    await user.click(await screen.findByRole("button", { name: "Delete Pizza Margherita" }));
    const dialog = screen.getByRole("dialog", { name: 'Are you sure you want to delete "Pizza Margherita"?' });
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The dish cannot be deleted");
    expect(screen.getByRole("heading", { name: "Pizza Margherita" })).toBeInTheDocument();
  });

  it("does not delete when the confirmation is cancelled", async () => {
    const api = mockApi({ "GET /dishes/get-all": { body: [makeDish()] } });
    const { user } = renderWithProviders(<AdminIndex />, { auth: admin });

    await user.click(await screen.findByRole("button", { name: "Delete Pizza Margherita" }));
    const dialog = screen.getByRole("dialog", { name: 'Are you sure you want to delete "Pizza Margherita"?' });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.calls("/dishes/delete/dish-1", "DELETE")).toHaveLength(0);
  });

  it("hides the delete action without the delete permission", async () => {
    mockApi({ "GET /dishes/get-all": { body: [makeDish()] } });
    renderWithProviders(<AdminIndex />, { auth: fakeAuth({ permissions: [Permissions.EditDish] }) });

    await screen.findByRole("heading", { name: "Pizza Margherita" });
    expect(screen.queryByRole("button", { name: /^Delete/ })).not.toBeInTheDocument();
  });
});
