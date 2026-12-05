import type { ReactNode } from "react";
import { useAuth } from "./useAuth";
import type { Permission } from "./permissions";

export interface CanProps {
  /** Required single permission */
  permission?: Permission;
  /** Array of permissions */
  permissions?: Permission[];
  /** When several permissions are given, whether ALL must match (default: false, matches ANY) */
  requireAll?: boolean;
  /** Content to render if authorized */
  children: ReactNode;
  /** Optional fallback content if not authorized */
  fallback?: ReactNode;
}

/** Renders its children only if the user holds the permission(s) the API will check. */
export function Can({
  permission,
  permissions,
  requireAll = false,
  children,
  fallback = null,
}: Readonly<CanProps>): ReactNode {
  const { authenticated, hasPermission, hasAnyPermission } = useAuth();

  if (!authenticated) {
    return <>{fallback}</>;
  }

  if (permission && !hasPermission(permission)) {
    return <>{fallback}</>;
  }

  if (permissions && permissions.length > 0) {
    const permissionsMatch = requireAll
      ? permissions.every((p) => hasPermission(p))
      : hasAnyPermission(permissions);
    if (!permissionsMatch) {
      return <>{fallback}</>;
    }
  }

  return <>{children}</>;
}

export default Can;
