import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Modal from "./Modal";

describe("Modal", () => {
  it("renders nothing while closed", () => {
    render(<Modal isOpen={false} onClose={vi.fn()} title="Hidden">Content</Modal>);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders a labelled dialog into the modal root while open", () => {
    render(<Modal isOpen onClose={vi.fn()} title="Add Image">Content</Modal>);

    const dialog = screen.getByRole("dialog", { name: "Add Image" });
    expect(dialog).toHaveTextContent("Content");
    expect(document.getElementById("modal")).toContainElement(dialog);
  });

  it("locks page scrolling while open and restores it when closed", () => {
    const { rerender } = render(<Modal isOpen onClose={vi.fn()}>x</Modal>);
    expect(document.body.style.overflow).toBe("hidden");

    rerender(<Modal isOpen={false} onClose={vi.fn()}>x</Modal>);
    expect(document.body.style.overflow).toBe("");
  });

  it("closes on the close button, Escape and a backdrop click, but not a click inside", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Modal isOpen onClose={onClose} title="Title"><p>Inside</p></Modal>);

    await user.click(screen.getByText("Inside"));
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Close modal" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("dialog").previousElementSibling as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("keeps keyboard focus inside the dialog", async () => {
    const user = userEvent.setup();
    render(
      <Modal isOpen onClose={vi.fn()} title="Title">
        <button>Last</button>
      </Modal>,
    );
    const close = screen.getByRole("button", { name: "Close modal" });
    const last = screen.getByRole("button", { name: "Last" });

    last.focus();
    await user.tab();
    expect(close).toHaveFocus();

    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });
});
