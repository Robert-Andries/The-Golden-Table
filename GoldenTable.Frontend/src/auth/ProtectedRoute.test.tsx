import { screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { fakeAuth, renderWithProviders } from "../test/render";
import { Permissions } from "./permissions";
import { ProtectedRoute } from "./ProtectedRoute";

function renderRoute(element: React.ReactNode, auth = fakeAuth()) {
  return renderWithProviders(null, {
    route: "/admin",
    auth,
    routes: (
      <Route path="/admin" element={element}>
        <Route index element={<p>Admin page</p>} />
      </Route>
    ),
  });
}

describe("ProtectedRoute", () => {
  it("waits while authentication starts", () => {
    renderRoute(<ProtectedRoute />, fakeAuth({ initialized: false }));

    expect(screen.getByText("Initialising...")).toBeInTheDocument();
  });

  it("sends a guest to the login page, coming back to the same page", () => {
    const auth = fakeAuth();
    renderRoute(<ProtectedRoute />, auth);

    expect(screen.getByText("Redirecting to login page...")).toBeInTheDocument();
    expect(auth.login).toHaveBeenCalledWith(window.location.href);
  });

  it("renders the child route when the user holds the permission", () => {
    renderRoute(
      <ProtectedRoute permission={Permissions.GetAllOrders} />,
      fakeAuth({ permissions: [Permissions.GetAllOrders] }),
    );

    expect(screen.getByText("Admin page")).toBeInTheDocument();
  });

  it("shows 403 with the missing permission", () => {
    renderRoute(<ProtectedRoute permission={Permissions.GetAllOrders} />, fakeAuth({ permissions: [] }));

    expect(screen.getByRole("heading", { name: "403 - Access Forbidden" })).toBeInTheDocument();
    expect(screen.getByText("Required permission: orders:get-all")).toBeInTheDocument();
  });

  it("lets in a user holding any of several permissions", () => {
    renderRoute(
      <ProtectedRoute permissions={[Permissions.CreateTag, Permissions.EditTag]} />,
      fakeAuth({ permissions: [Permissions.EditTag] }),
    );

    expect(screen.getByText("Admin page")).toBeInTheDocument();
  });

  it("requires every permission with requireAll", () => {
    renderRoute(
      <ProtectedRoute permissions={[Permissions.CreateTag, Permissions.EditTag]} requireAll />,
      fakeAuth({ permissions: [Permissions.EditTag] }),
    );

    expect(screen.getByText("Required permission: dishes:create-tag and dishes:edit-tag")).toBeInTheDocument();
  });

  it("renders explicit children instead of the child route", () => {
    renderRoute(
      <ProtectedRoute permission={Permissions.CreateDish}>
        <p>Add dish form</p>
      </ProtectedRoute>,
      fakeAuth({ permissions: [Permissions.CreateDish] }),
    );

    expect(screen.getByText("Add dish form")).toBeInTheDocument();
  });

  it("does not let a role named admin in", () => {
    renderRoute(
      <ProtectedRoute permission={Permissions.CreateDish} />,
      fakeAuth({ permissions: [], roles: ["admin"] }),
    );

    expect(screen.queryByText("Admin page")).not.toBeInTheDocument();
  });
});
