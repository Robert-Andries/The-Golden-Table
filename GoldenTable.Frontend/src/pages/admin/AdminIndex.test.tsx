import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
});
