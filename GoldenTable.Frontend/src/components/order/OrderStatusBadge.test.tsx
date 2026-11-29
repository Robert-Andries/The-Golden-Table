import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import OrderStatusBadge from "./OrderStatusBadge";

describe("OrderStatusBadge", () => {
  it.each(["Placed", "Confirmed", "Preparing", "Sent", "Rejected", "Cancelled"] as const)(
    "shows the %s status with its own style",
    (status) => {
      render(<OrderStatusBadge status={status} />);

      const badge = screen.getByText(status);
      expect(badge).toHaveClass("badge", status);
    },
  );
});
