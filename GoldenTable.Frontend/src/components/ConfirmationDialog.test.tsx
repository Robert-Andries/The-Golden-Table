import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ConfirmationDialog from "./ConfirmationDialog";

function setup(props: Partial<Parameters<typeof ConfirmationDialog>[0]> = {}) {
  const onClose = vi.fn();
  const onSubmit = vi.fn();
  render(
    <ConfirmationDialog
      isOpen
      onClose={onClose}
      onSubmit={onSubmit}
      title="Are you sure?"
      message="This cannot be undone."
      {...props}
    />,
  );
  return { onClose, onSubmit, user: userEvent.setup() };
}

describe("ConfirmationDialog", () => {
  it("shows the title and message", () => {
    setup();

    expect(screen.getByRole("dialog", { name: "Are you sure?" })).toHaveTextContent("This cannot be undone.");
  });

  it("submits and closes at once when it does not track the operation", async () => {
    const { onClose, onSubmit, user } = setup();

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays open after submit when it tracks the operation", async () => {
    const { onClose, onSubmit, user } = setup({ pending: false });

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("blocks every way out and a second submit while pending", async () => {
    const { onClose, onSubmit, user } = setup({ pending: true });

    expect(screen.getByRole("button", { name: "Working..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close modal" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows why the operation failed", () => {
    setup({ pending: false, errors: ["Failed to delete image: Not found."] });

    expect(screen.getByRole("alert")).toHaveTextContent("Failed to delete image: Not found.");
  });

  it("cancels without submitting", async () => {
    const { onClose, onSubmit, user } = setup();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
