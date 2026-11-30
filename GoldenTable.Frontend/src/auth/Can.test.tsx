import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeAuth, renderWithProviders } from "../test/render";
import { Can } from "./Can";
import { Permissions } from "./permissions";

describe("Can", () => {
  it("hides the content from a guest", () => {
    renderWithProviders(<Can permission={Permissions.CreateDish}>Add dish</Can>);

    expect(screen.queryByText("Add dish")).not.toBeInTheDocument();
  });

  it("shows the content when the user holds the permission", () => {
    renderWithProviders(<Can permission={Permissions.CreateDish}>Add dish</Can>, {
      auth: fakeAuth({ permissions: [Permissions.CreateDish] }),
    });

    expect(screen.getByText("Add dish")).toBeInTheDocument();
  });

  it("renders the fallback when the permission is missing", () => {
    renderWithProviders(
      <Can permission={Permissions.CreateDish} fallback="Not allowed">
        Add dish
      </Can>,
      { auth: fakeAuth({ permissions: [Permissions.EditDish] }) },
    );

    expect(screen.getByText("Not allowed")).toBeInTheDocument();
  });

  it("does not let a role named admin stand in for a permission", () => {
    renderWithProviders(<Can permission={Permissions.CreateDish}>Add dish</Can>, {
      auth: fakeAuth({ permissions: [], roles: ["admin"] }),
    });

    expect(screen.queryByText("Add dish")).not.toBeInTheDocument();
  });

  it("needs any one of several permissions by default, and all of them with requireAll", () => {
    const auth = fakeAuth({ permissions: [Permissions.EditTag] });
    const tagPermissions = [Permissions.EditTag, Permissions.DeleteTag];

    renderWithProviders(
      <>
        <Can permissions={tagPermissions}>Any</Can>
        <Can permissions={tagPermissions} requireAll>All</Can>
      </>,
      { auth },
    );

    expect(screen.getByText("Any")).toBeInTheDocument();
    expect(screen.queryByText("All")).not.toBeInTheDocument();
  });
});
