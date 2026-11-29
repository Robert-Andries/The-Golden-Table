import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Permissions } from "../auth/permissions";
import { fakeAuth, renderWithProviders } from "../test/render";
import MainHeader from "./MainHeader";

function navLinks(): string[] {
  return within(screen.getByRole("navigation"))
    .getAllByRole("link")
    .map((link) => link.textContent ?? "");
}

describe("MainHeader", () => {
  it("offers a guest the shop, the cart and a way to connect", async () => {
    const auth = fakeAuth();
    const { user } = renderWithProviders(<MainHeader />, { auth });

    expect(navLinks()).toEqual(["Home", "Shop", "Cart"]);
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(auth.login).toHaveBeenCalledTimes(1);
  });

  it("shows the number of units in the cart", () => {
    renderWithProviders(<MainHeader />, {
      cart: [
        { dishId: "a", sizeName: null, quantity: 2 },
        { dishId: "b", sizeName: null, quantity: 1 },
      ],
    });

    expect(screen.getByRole("link", { name: "Cart (3)" })).toBeInTheDocument();
  });

  it("gives a customer their orders and a disconnect button", async () => {
    const auth = fakeAuth({ permissions: [Permissions.CreateOrder, Permissions.ViewOwnOrders] });
    const { user } = renderWithProviders(<MainHeader />, { auth });

    expect(navLinks()).toEqual(["Home", "Shop", "My orders", "Cart"]);
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(auth.logout).toHaveBeenCalledTimes(1);
  });

  it("hides the cart from an account that may not order", () => {
    renderWithProviders(<MainHeader />, { auth: fakeAuth({ permissions: [] }) });

    expect(navLinks()).toEqual(["Home", "Shop"]);
  });

  it("shows the admin link to anyone holding one admin permission", () => {
    renderWithProviders(<MainHeader />, { auth: fakeAuth({ permissions: [Permissions.GetAllOrders] }) });

    expect(navLinks()).toContain("Admin");
  });

  it("does not treat a role merely named admin as admin access", () => {
    renderWithProviders(<MainHeader />, {
      auth: fakeAuth({ permissions: [], roles: ["admin"] }),
    });

    expect(navLinks()).not.toContain("Admin");
  });
});
