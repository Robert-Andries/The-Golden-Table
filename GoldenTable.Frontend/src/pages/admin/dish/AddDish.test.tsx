import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeTag } from "../../../test/fixtures";
import { mockApi } from "../../../test/mockApi";
import { renderWithProviders } from "../../../test/render";
import AddDish from "./AddDish";

describe("AddDish", () => {
  it("loads the tags, then shows an empty form", async () => {
    mockApi({ "GET /dishes/tags/get-all": { body: [makeTag()], delayMs: 20 } });
    renderWithProviders(<AddDish />);

    expect(screen.getByText("Loading form...")).toBeInTheDocument();
    expect(await screen.findByLabelText("Name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Italian" })).toBeInTheDocument();
  });

  it("works without any tag in the catalog", async () => {
    mockApi({ "GET /dishes/tags/get-all": { body: [] } });
    renderWithProviders(<AddDish />);

    expect(await screen.findByRole("button", { name: "Submit" })).toBeEnabled();
  });

  it("shows a failure to load the tags with a way to retry", async () => {
    let attempt = 0;
    mockApi({
      "GET /dishes/tags/get-all": () => (++attempt === 1 ? { status: 404, body: { detail: "Gone" } } : { body: [] }),
    });
    const { user } = renderWithProviders(<AddDish />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the tags needed by the form");
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByLabelText("Name")).toBeInTheDocument();
  });
});
