import { render, screen } from "@testing-library/react";
import { createMemoryRouter, data, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApplicationError } from "../../common/ApplicationError";
import RouteErrorBoundary from "./RouteErrorBoundary";

function renderThrowing(error: unknown) {
  const router = createMemoryRouter([
    {
      path: "/",
      errorElement: <RouteErrorBoundary />,
      loader: () => {
        throw error;
      },
      element: <p>never shown</p>,
    },
  ]);
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("RouteErrorBoundary", () => {
  it("shows the status of a route error response", async () => {
    renderThrowing(data(null, { status: 401, statusText: "Unauthorized" }));

    expect(await screen.findByRole("heading", { name: "401 - Unauthorized" })).toBeInTheDocument();
  });

  it("shows the not found page for an application 404", async () => {
    renderThrowing(new ApplicationError("Dish not found", 404));

    expect(await screen.findByRole("heading", { name: "404 - Not Found" })).toBeInTheDocument();
  });

  it("shows the code and message of another application error", async () => {
    renderThrowing(new ApplicationError("Dish ID is missing from the URL.", 400));

    expect(await screen.findByRole("heading", { name: "Fault Code: 400" })).toBeInTheDocument();
    expect(screen.getByText("Dish ID is missing from the URL.")).toBeInTheDocument();
  });

  it("falls back to a generic failure for anything else", async () => {
    renderThrowing(new Error("Boom"));

    expect(await screen.findByRole("heading", { name: "Catastrophic System Failure" })).toBeInTheDocument();
    expect(screen.getByText("Boom")).toBeInTheDocument();
  });
});
