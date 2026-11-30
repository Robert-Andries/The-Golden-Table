export interface UserProfile {
  id?: string;
  username?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
}

import type { Permission } from "./permissions";

export interface AuthContextValue {
  initialized: boolean;
  authenticated: boolean;
  user: UserProfile | null;
  username?: string;
  email?: string;
  /** The roles the API sees in the token: the API client's roles only. */
  roles: string[];
  token?: string;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  login: (redirectUri?: string) => Promise<void>;
  logout: (redirectUri?: string) => Promise<void>;
  register: (redirectUri?: string) => Promise<void>;
  getToken: () => Promise<string | undefined>;
}
