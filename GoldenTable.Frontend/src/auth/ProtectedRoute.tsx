import { useEffect, type ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "./useAuth";
import type { Permission } from "./permissions";
import { LoadingScreen } from "../components/LoadingScreen";
import { Forbidden } from "../components/Forbidden";

interface ProtectedRouteProps {
  children?: ReactNode;
  /** Required single permission */
  permission?: Permission;
  /** Array of permissions */
  permissions?: Permission[];
  /** When several permissions are given, whether ALL must match (default: false, matches ANY) */
  requireAll?: boolean;
  redirectUri?: string;
}

export function ProtectedRoute({
  children,
  permission,
  permissions,
  requireAll = false,
  redirectUri,
}: Readonly<ProtectedRouteProps>): ReactNode {
  const { initialized, authenticated, hasPermission, hasAnyPermission, login } = useAuth();

  useEffect(() => {
    if (initialized && !authenticated) {
      void login(redirectUri ?? window.location.href);
    }
  }, [initialized, authenticated, login, redirectUri]);

  if (!initialized) {
    return <LoadingScreen message="Initialising..." />;
  }

  if (!authenticated) {
    return <LoadingScreen message="Redirecting to login page..." />;
  }

  if (permission && !hasPermission(permission)) {
    return <Forbidden requiredPermission={permission} />;
  }

  if (permissions && permissions.length > 0) {
    const permissionsMatch = requireAll
      ? permissions.every((p) => hasPermission(p))
      : hasAnyPermission(permissions);
    if (!permissionsMatch) {
      return (
        <Forbidden
          requiredPermission={permissions.join(requireAll ? " and " : " or ")}
        />
      );
    }
  }

  return children ? <>{children}</> : <Outlet />;
}

export default ProtectedRoute;
