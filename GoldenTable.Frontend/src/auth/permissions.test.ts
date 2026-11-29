import { describe, expect, it } from "vitest";
import { AdminAreaPermissions, apiClientId, extractApiRoles, Permissions } from "./permissions";

describe("extractApiRoles", () => {
  it("reads the roles of the API client only", () => {
    const roles = extractApiRoles({
      [apiClientId]: { roles: ["admin", "dishes:create"] },
      "goldentable-public-client": { roles: ["dishes:edit"] },
      account: { roles: ["manage-account"] },
    });

    expect(roles).toEqual(["admin", "dishes:create"]);
  });

  it("matches the client name ignoring case, like the API", () => {
    expect(extractApiRoles({ [apiClientId.toUpperCase()]: { roles: ["orders:create"] } })).toEqual([
      "orders:create",
    ]);
  });

  it("returns no roles without resource access", () => {
    expect(extractApiRoles(undefined)).toEqual([]);
    expect(extractApiRoles({})).toEqual([]);
  });
});

describe("Permissions", () => {
  it("lets every admin page be reached through the admin area permissions", () => {
    expect(AdminAreaPermissions).toEqual(
      expect.arrayContaining([
        Permissions.CreateDish,
        Permissions.EditDish,
        Permissions.CreateImage,
        Permissions.CreateTag,
        Permissions.GetAllOrders,
        Permissions.GetOrderById,
      ]),
    );
    expect(AdminAreaPermissions).not.toContain(Permissions.CreateOrder);
  });
});
