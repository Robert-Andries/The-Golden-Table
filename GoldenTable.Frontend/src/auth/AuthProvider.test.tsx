import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const keycloak = vi.hoisted(() => ({
  init: vi.fn<() => Promise<boolean>>(),
  login: vi.fn(async () => {}),
  logout: vi.fn(async () => {}),
  register: vi.fn(async () => {}),
  updateToken: vi.fn(async () => false),
  authenticated: false as boolean,
  token: undefined as string | undefined,
  tokenParsed: undefined as Record<string, unknown> | undefined,
  realmAccess: undefined as { roles: string[] } | undefined,
  resourceAccess: undefined as Record<string, { roles: string[] }> | undefined,
}));

vi.mock("./keycloak", () => ({
  keycloak,
  getValidToken: vi.fn(async () => keycloak.token),
  default: keycloak,
}));

/** A fresh AuthProvider for each test: it starts Keycloak only once per module instance. */
async function renderProvider() {
  vi.resetModules();
  const { AuthProvider } = await import("./AuthProvider");
  const { useAuth } = await import("./useAuth");

  function Consumer() {
    const auth = useAuth();
    return (
      <div>
        <p>{auth.authenticated ? `Signed in as ${auth.user?.fullName}` : "Guest"}</p>
        <p data-testid="roles">{auth.roles.join(",")}</p>
        <p>{auth.hasPermission("dishes:create") ? "Can create dishes" : "Cannot create dishes"}</p>
        <button onClick={() => auth.login("http://app.test/back")}>Login</button>
        <button onClick={() => auth.logout()}>Logout</button>
      </div>
    );
  }

  render(
    <AuthProvider>
      <Consumer />
    </AuthProvider>,
  );
  return userEvent.setup();
}

function signIn(roles: { realm?: string[]; clients?: Record<string, string[]> }) {
  keycloak.init.mockImplementation(async () => {
    keycloak.authenticated = true;
    keycloak.token = "token";
    keycloak.tokenParsed = { sub: "user-1", preferred_username: "jane", given_name: "Jane", family_name: "Doe" };
    keycloak.realmAccess = { roles: roles.realm ?? [] };
    keycloak.resourceAccess = Object.fromEntries(
      Object.entries(roles.clients ?? {}).map(([client, r]) => [client, { roles: r }]),
    );
    return true;
  });
}

beforeEach(() => {
  Object.assign(keycloak, {
    authenticated: false,
    token: undefined,
    tokenParsed: undefined,
    realmAccess: undefined,
    resourceAccess: undefined,
  });
  keycloak.init.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("AuthProvider", () => {
  it("shows a loading screen until Keycloak has started", async () => {
    keycloak.init.mockReturnValue(new Promise(() => {}));
    await renderProvider();

    expect(screen.getByText("Initialising authentication...")).toBeInTheDocument();
  });

  it("continues as a guest when the user is not signed in", async () => {
    keycloak.init.mockResolvedValue(false);
    await renderProvider();

    expect(await screen.findByText("Guest")).toBeInTheDocument();
    expect(screen.getByText("Cannot create dishes")).toBeInTheDocument();
  });

  it("continues as a guest when Keycloak fails to start", async () => {
    keycloak.init.mockRejectedValue(new Error("Keycloak is down"));
    await renderProvider();

    expect(await screen.findByText("Guest")).toBeInTheDocument();
  });

  it("reads the user and only the API client's roles from the token", async () => {
    signIn({
      realm: ["admin", "dishes:create"],
      clients: {
        "goldentable-confidential-client": ["customer", "orders:create"],
        "goldentable-public-client": ["dishes:create"],
      },
    });
    await renderProvider();

    expect(await screen.findByText("Signed in as Jane Doe")).toBeInTheDocument();
    expect(screen.getByTestId("roles")).toHaveTextContent(/^customer,orders:create$/);
    expect(screen.getByText("Cannot create dishes")).toBeInTheDocument();
  });

  it("grants a permission held as a role of the API client", async () => {
    signIn({ clients: { "goldentable-confidential-client": ["dishes:create"] } });
    await renderProvider();

    expect(await screen.findByText("Can create dishes")).toBeInTheDocument();
  });

  it("clears the session when Keycloak logs the user out", async () => {
    signIn({ clients: { "goldentable-confidential-client": ["dishes:create"] } });
    await renderProvider();
    await screen.findByText("Signed in as Jane Doe");

    const { act } = await import("@testing-library/react");
    act(() => (keycloak as unknown as { onAuthLogout: () => void }).onAuthLogout());

    expect(screen.getByText("Guest")).toBeInTheDocument();
    expect(screen.getByTestId("roles")).toBeEmptyDOMElement();
  });

  it("passes login and logout through to Keycloak", async () => {
    keycloak.init.mockResolvedValue(false);
    const user = await renderProvider();
    await screen.findByText("Guest");

    await user.click(screen.getByRole("button", { name: "Login" }));
    await user.click(screen.getByRole("button", { name: "Logout" }));

    expect(keycloak.login).toHaveBeenCalledWith({ redirectUri: "http://app.test/back" });
    expect(keycloak.logout).toHaveBeenCalledWith({ redirectUri: window.location.origin });
  });
});
