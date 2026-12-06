import type { KeycloakResourceAccess } from "keycloak-js";

/**
 * The permissions the API checks, one per endpoint. Each is a Keycloak client role and
 * the backend tests for it by exact name (RequirePermission -> RequireRole). Composite
 * roles such as "admin" or "customer" grant nothing on their own: Keycloak expands them
 * into these roles inside the token, and only those expanded roles are checked.
 */
export const Permissions = {
  CreateDish: "dishes:create",
  EditDish: "dishes:edit",
  DeleteDish: "dishes:delete",
  CreateTag: "dishes:create-tag",
  EditTag: "dishes:edit-tag",
  DeleteTag: "dishes:delete-tag",
  CreateImage: "dishes:create-image",
  EditImage: "dishes:edit-image",
  DeleteImage: "dishes:delete-image",
  GetAllOrders: "orders:get-all",
  GetOrderById: "orders:get-by-id",
  ChangeStatus: "orders:change-status",
  CreateOrder: "orders:create",
  ViewOwnOrders: "orders:view-own-orders",
  ModifyItems: "orders:modify-items",
  RequestCancel: "orders:request-cancel",
  UpdateAddress: "orders:update-address",
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

export const ImagePermissions: Permission[] = [
  Permissions.CreateImage,
  Permissions.EditImage,
  Permissions.DeleteImage,
];

export const TagPermissions: Permission[] = [
  Permissions.CreateTag,
  Permissions.EditTag,
  Permissions.DeleteTag,
];

export const StaffOrderPermissions: Permission[] = [
  Permissions.GetAllOrders,
  Permissions.GetOrderById,
  Permissions.ChangeStatus,
];

/** Anything the admin area lets a user do; holding one of them is enough to enter it. */
export const AdminAreaPermissions: Permission[] = [
  Permissions.CreateDish,
  Permissions.EditDish,
  Permissions.DeleteDish,
  ...TagPermissions,
  ...ImagePermissions,
  ...StaffOrderPermissions,
];

/**
 * The client whose roles the API reads (backend setting Keycloak:ClientId). It is not
 * the SPA's own client: the SPA logs in with the public client, but the permissions are
 * roles of the confidential client and arrive in resource_access under its name.
 */
export const apiClientId: string =
  import.meta.env.VITE_KEYCLOAK_API_CLIENT_ID || "goldentable-confidential-client";

/**
 * The roles the API will see for this token, read exactly like the backend's
 * KeycloakClaimsTransformation: only the roles of the API client (client name matched
 * ignoring case). Realm roles and other clients' roles are ignored, and no role name
 * is given a meaning beyond itself.
 */
export function extractApiRoles(resourceAccess: KeycloakResourceAccess | undefined): string[] {
  const clientRoles = Object.entries(resourceAccess ?? {})
    .filter(([clientName]) => clientName.toLowerCase() === apiClientId.toLowerCase())
    .flatMap(([, access]) => access.roles ?? []);

  return Array.from(new Set(clientRoles));
}
