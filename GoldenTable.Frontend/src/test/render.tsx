import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";

import { AuthContext } from "../auth/AuthContext";
import type { Permission } from "../auth/permissions";
import type { AuthContextValue } from "../auth/types";
import { CartProvider } from "../cart/CartProvider";
import queryClient from "../communication/common/queryClient";
import type { OrderItem } from "../types/order";

type AuthOptions = {
  /** Permissions the signed-in user holds; omit for a guest. */
  permissions?: Permission[];
} & Partial<AuthContextValue>;

/** An auth context for a guest, or for a signed-in user holding exactly the given permissions. */
export function fakeAuth({ permissions, ...overrides }: AuthOptions = {}): AuthContextValue {
  const authenticated = permissions !== undefined;
  const roles: string[] = permissions ?? [];
  return {
    initialized: true,
    authenticated,
    user: authenticated ? { id: "user-1", username: "jane", email: "jane@test.dev", firstName: "Jane", fullName: "Jane Doe" } : null,
    roles,
    hasPermission: (p) => roles.includes(p),
    hasAnyPermission: (ps) => ps.some((p) => roles.includes(p)),
    login: vi.fn(async () => {}),
    logout: vi.fn(async () => {}),
    register: vi.fn(async () => {}),
    getToken: vi.fn(async () => undefined),
    ...overrides,
  };
}

type RenderOptions = {
  /** URL the app starts on. */
  route?: string;
  /** Route pattern the component is mounted under, for useParams. */
  path?: string;
  /** Navigation state for the starting entry. */
  state?: unknown;
  auth?: AuthContextValue;
  cart?: OrderItem[];
  /** Extra routes, e.g. a parent layout for nested routes. */
  routes?: ReactNode;
};

/** Shows the current location, so tests can assert where a navigation went. */
function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

export function renderWithProviders(ui: ReactNode, options: RenderOptions = {}) {
  const { route = "/", path = "*", state, auth = fakeAuth(), cart = [], routes } = options;
  localStorage.setItem("goldentable-cart", JSON.stringify(cart));

  const user = userEvent.setup();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <CartProvider>
          <MemoryRouter initialEntries={[{ pathname: route, state }]}>
            <Routes>
              {routes ?? <Route path={path} element={ui} />}
              {path !== "*" && !routes && <Route path="*" element={null} />}
            </Routes>
            <LocationProbe />
          </MemoryRouter>
        </CartProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );

  return { ...result, user, auth };
}

/** The current pathname, as shown by the probe. */
export function currentPath(): string {
  return document.querySelector('[data-testid="location"]')?.textContent ?? "";
}
