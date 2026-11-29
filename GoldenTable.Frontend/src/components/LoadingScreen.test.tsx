import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LoadingScreen from "./LoadingScreen";

describe("LoadingScreen", () => {
  it("shows a status spinner with the default message", () => {
    render(<LoadingScreen />);

    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows a custom message", () => {
    render(<LoadingScreen message="Initialising authentication..." />);

    expect(screen.getByText("Initialising authentication...")).toBeInTheDocument();
  });
});
