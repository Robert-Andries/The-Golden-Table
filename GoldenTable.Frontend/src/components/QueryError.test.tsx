import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import QueryError from "./QueryError";

describe("QueryError", () => {
  it("announces the error with its title and message", () => {
    render(<QueryError title="Could not load the menu" error={new Error("Server unavailable")} />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Could not load the menu.");
    expect(alert).toHaveTextContent("Server unavailable");
  });

  it("has no retry button without onRetry", () => {
    render(<QueryError error={new Error("Nope")} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("calls onRetry when the user tries again", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<QueryError error={new Error("Nope")} onRetry={onRetry} />);

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("disables the button while retrying", () => {
    render(<QueryError error={new Error("Nope")} onRetry={vi.fn()} retrying />);

    expect(screen.getByRole("button", { name: "Retrying..." })).toBeDisabled();
  });
});
