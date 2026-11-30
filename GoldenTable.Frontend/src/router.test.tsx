import { act, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AuthContext } from "./auth/AuthContext";
import { AdminAreaPermissions, Permissions, type Permission } from "./auth/permissions";
import { CartProvider } from "./cart/CartProvider";
import queryClient from "./communication/common/queryClient";
import router from "./router";
import { mockApi } from "./test/mockApi";
import { fakeAuth } from "./test/render";

async function visit(path: string, permissions?: Permission[]) {
  await act(() => router.navigate(path));
  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={fakeAuth({ permissions })}>
        <CartProvider>
          <RouterProvider router={router} />
        </CartProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

const forbidden = () => screen.findByRole("heading", { name: "403 - Access Forbidden" });

/** The 403 page names the permission that was missing. */
async function expectForbiddenFor(permission: Permission) {
  expect(await forbidden()).toBeInTheDocument();
  expect(screen.getByText(new RegExp(`Required permission: .*${permission}`))).toBeInTheDocument();
}

beforeEach(() => {
  mockApi({
    "GET /dishes/get-all": { body: [] },
    "GET /dishes/tags/get-all": { body: [] },
    "GET /images/get-all": { body: [] },
    "GET /orders/get-all": { body: [] },
    "GET /orders/my-orders": { body: [] },
  });
});

describe("router", () => {
  it("serves the public pages to a guest", async () => {
    await visit("/shop");

    expect(await screen.findByText("No dishes found!")).toBeInTheDocument();
  });

  it("shows the not found page for an unknown URL", async () => {
    await visit("/no-such-page");

    expect(await screen.findByRole("heading", { name: "404 - Not Found" })).toBeInTheDocument();
  });

  it("sends a guest who opens an admin page to the login", async () => {
    await visit("/admin");

    expect(await screen.findByText("Redirecting to login page...")).toBeInTheDocument();
  });

  it("lets any admin permission into the dashboard", async () => {
    await visit("/admin", [Permissions.GetAllOrders]);

    expect(await screen.findByRole("heading", { name: "Admin Dashboard" })).toBeInTheDocument();
  });

  it("keeps a user without admin permissions out of the dashboard", async () => {
    await visit("/admin", [Permissions.CreateOrder]);

    expect(await forbidden()).toBeInTheDocument();
  });

  it.each<[string, Permission, Permission]>([
    ["/admin/add", Permissions.CreateDish, Permissions.EditDish],
    ["/admin/edit/dish-1", Permissions.EditDish, Permissions.CreateDish],
    ["/admin/images", Permissions.DeleteImage, Permissions.CreateTag],
    ["/admin/tags", Permissions.EditTag, Permissions.CreateImage],
    ["/admin/orders", Permissions.GetAllOrders, Permissions.GetOrderById],
    ["/admin/orders/order-1", Permissions.GetOrderById, Permissions.GetAllOrders],
  ])("guards %s with the permission its API calls need", async (path, needed, other) => {
    await visit(path, [other]);
    await expectForbiddenFor(needed);
  });

  it("opens an admin page for a user holding its permission", async () => {
    await visit("/admin/tags", [Permissions.CreateTag]);

    expect(await screen.findByRole("heading", { name: "Tags Management" })).toBeInTheDocument();
  });

  it("lets a customer into their orders only with the permission", async () => {
    await visit("/orders", [Permissions.ViewOwnOrders]);
    expect(await screen.findByRole("heading", { name: "My orders" })).toBeInTheDocument();
  });

  it("keeps an account without view-own-orders out of the orders page", async () => {
    await visit("/orders", AdminAreaPermissions);

    await expectForbiddenFor(Permissions.ViewOwnOrders);
  });
});
