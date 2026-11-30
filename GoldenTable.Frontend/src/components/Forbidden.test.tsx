import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeAuth, renderWithProviders } from "../test/render";
import Forbidden from "./Forbidden";

describe("Forbidden", () => {
  it("explains the missing permission and shows who is signed in", () => {
    renderWithProviders(<Forbidden requiredPermission="dishes:create" />, {
      auth: fakeAuth({ permissions: [] }),
    });

    expect(screen.getByRole("heading", { name: "403 - Access Forbidden" })).toBeInTheDocument();
    expect(screen.getByText("Required permission: dishes:create")).toBeInTheDocument();
    expect(screen.getByText("Current user")).toBeInTheDocument();
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
  });

  it("links home and disconnects the user", async () => {
    const auth = fakeAuth({ permissions: [] });
    const { user } = renderWithProviders(<Forbidden />, { auth });

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    await user.click(screen.getByRole("button", { name: "Disconnect" }));

    expect(auth.logout).toHaveBeenCalledTimes(1);
  });

  it("has no user section for a guest", () => {
    renderWithProviders(<Forbidden />);

    expect(screen.queryByText("Current user")).not.toBeInTheDocument();
  });
});
