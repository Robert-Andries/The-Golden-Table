import { screen, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { makeImage, makeTag } from "../../../test/fixtures";
import { mockApi, type Routes } from "../../../test/mockApi";
import { renderWithProviders } from "../../../test/render";
import AddDishForm from "./AddDishForm";

const tags = [makeTag({ id: "tag-it", value: "Italian" }), makeTag({ id: "tag-vg", value: "Vegan" })];

function renderForm(routes: Routes = {}) {
  const api = mockApi({ "GET /images/get-all": { body: [makeImage()] }, ...routes });
  const result = renderWithProviders(null, {
    route: "/admin/add",
    routes: (
      <>
        <Route path="/admin/add" element={<AddDishForm tagData={tags} />} />
        <Route path="/admin" element={<p>Admin dashboard</p>} />
      </>
    ),
  });
  return { ...result, api };
}

async function fillValidDish(user: ReturnType<typeof renderForm>["user"]) {
  await user.type(screen.getByLabelText("Name"), "Lasagna");
  await user.type(screen.getByLabelText("Description"), "Layers of pasta");
  await user.clear(screen.getByLabelText("Base price amount"));
  await user.type(screen.getByLabelText("Base price amount"), "42");
}

describe("AddDishForm", () => {
  it("shows every validation error and sends nothing", async () => {
    const { user, api } = renderForm();

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Name has to be at least 3 characters long!")).toBeInTheDocument();
    expect(screen.getByText("Description has to be at least 5 characters long!")).toBeInTheDocument();
    expect(screen.getByText("Base price has to be greater than 0!")).toBeInTheDocument();
    expect(api.calls("/dishes/create")).toHaveLength(0);
  });

  it("rejects an unknown currency", async () => {
    const { user } = renderForm();
    await fillValidDish(user);
    await user.clear(screen.getByLabelText("Base price currency"));
    await user.type(screen.getByLabelText("Base price currency"), "USD");

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Currency is not valid!")).toBeInTheDocument();
  });

  it("creates the dish with the chosen tags and images, then returns to the dashboard", async () => {
    const { user, api } = renderForm({ "POST /dishes/create": { status: 204 } });
    await fillValidDish(user);
    await user.click(screen.getByRole("button", { name: "Vegan" }));
    await user.click(screen.getByRole("button", { name: "Select Images" }));
    await user.click(await screen.findByRole("checkbox", { name: "Pizza" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("img", { name: "Dish image 1" })).toHaveAttribute("src", makeImage().uri);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
    expect(api.calls("/dishes/create")[0].body).toEqual({
      name: "Lasagna",
      description: "Layers of pasta",
      basePriceAmount: 42,
      basePriceCurrency: "RON",
      dishSizes: [],
      nutritionalInformation: {
        kcal: 0,
        gramsOfFat: 0,
        gramsOfCarbohydrates: 0,
        gramsOfSugar: 0,
        gramsOfProtein: 0,
        gramsOfSalt: 0,
      },
      imageIds: ["image-1"],
      dishCategory: "Main Course",
      tagIds: ["tag-vg"],
    });
  });

  it("keeps the entered values and shows the server's refusal", async () => {
    const { user } = renderForm({ "POST /dishes/create": { status: 409, body: { detail: "A dish with this name exists" } } });
    await fillValidDish(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText(/A dish with this name exists/)).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Lasagna");
  });

  it("blocks a second submit while the dish is being created", async () => {
    const { user, api } = renderForm({ "POST /dishes/create": { status: 204, delayMs: 50 } });
    await fillValidDish(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));
    const pending = await screen.findByRole("button", { name: "Submitting..." });
    expect(pending).toBeDisabled();

    await screen.findByText("Admin dashboard");
    expect(api.calls("/dishes/create")).toHaveLength(1);
  });
});
