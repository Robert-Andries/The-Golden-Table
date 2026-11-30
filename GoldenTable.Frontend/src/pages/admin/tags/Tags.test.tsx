import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Permissions, TagPermissions } from "../../../auth/permissions";
import { makeTag } from "../../../test/fixtures";
import { mockApi } from "../../../test/mockApi";
import { fakeAuth, renderWithProviders } from "../../../test/render";
import Tags from "./Tags";

const tags = [makeTag({ id: "t1", value: "Italian" }), makeTag({ id: "t2", value: "Vegan" })];

describe("Tags", () => {
  it("lists the tags", async () => {
    mockApi({ "GET /dishes/tags/get-all": { body: tags, delayMs: 20 } });
    renderWithProviders(<Tags />, { auth: fakeAuth({ permissions: TagPermissions }) });

    expect(screen.getByText("Loading tags...")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Italian" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vegan" })).toBeInTheDocument();
  });

  it("keeps the create action usable when there are no tags", async () => {
    mockApi({ "GET /dishes/tags/get-all": { body: [] } });
    const { user } = renderWithProviders(<Tags />, { auth: fakeAuth({ permissions: [Permissions.CreateTag] }) });

    expect(await screen.findByText("No tags found!")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add a tag" }));
    expect(screen.getByRole("heading", { name: "Create Tag" })).toBeInTheDocument();
  });

  it("opens a tag for editing", async () => {
    mockApi({ "GET /dishes/tags/get-all": { body: tags } });
    const { user } = renderWithProviders(<Tags />, { auth: fakeAuth({ permissions: TagPermissions }) });

    await user.click(await screen.findByRole("button", { name: "Vegan" }));

    expect(screen.getByRole("heading", { name: "Modify Tag" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Vegan");
  });

  it("does not open tags for a user who can only create them", async () => {
    mockApi({ "GET /dishes/tags/get-all": { body: tags } });
    const { user } = renderWithProviders(<Tags />, { auth: fakeAuth({ permissions: [Permissions.CreateTag] }) });

    await user.click(await screen.findByText("Vegan"));

    expect(screen.queryByRole("heading", { name: "Modify Tag" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Vegan" })).not.toBeInTheDocument();
  });

  it("shows a failure to load the tags, keeping the create action", async () => {
    mockApi({ "GET /dishes/tags/get-all": { status: 404, body: { detail: "Not found" } } });
    renderWithProviders(<Tags />, { auth: fakeAuth({ permissions: TagPermissions }) });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the tags");
    expect(screen.getByRole("button", { name: "Add a tag" })).toBeInTheDocument();
  });
});
