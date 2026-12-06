import { fireEvent, screen, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { makeDish, makeTag } from "../../../test/fixtures";
import { mockApi, type Routes } from "../../../test/mockApi";
import { renderWithProviders } from "../../../test/render";
import EditDishForm from "./EditDishForm";

const tags = [makeTag({ id: "tag-it", value: "Italian" }), makeTag({ id: "tag-vg", value: "Vegan" })];
const dish = makeDish({
  tags: ["Italian"],
  imageIds: ["image-1"],
  imagesUris: ["https://images.test/pizza.png"],
  sizes: [{ name: "Large", priceAdded: 10, weight: 500 }],
});

function renderForm(routes: Routes = {}, initialDish = dish) {
  const api = mockApi(routes);
  const result = renderWithProviders(null, {
    route: "/admin/edit/dish-1",
    routes: (
      <>
        <Route path="/admin/edit/:id" element={<EditDishForm data={initialDish} tagData={tags} />} />
        <Route path="/admin" element={<p>Admin dashboard</p>} />
      </>
    ),
  });
  return { ...result, api };
}

describe("EditDishForm", () => {
  it("starts from the dish's current values", () => {
    renderForm();

    expect(screen.getByLabelText("Name")).toHaveValue("Pizza Margherita");
    expect(screen.getByLabelText("Base price amount")).toHaveValue(30);
    expect(screen.getByLabelText("Energy (Kcal)")).toHaveValue(250);
    expect(screen.getByLabelText("Size name")).toHaveValue("Large");
    expect(screen.getByLabelText("Weight (g)")).toHaveValue(500);
    expect(screen.getByLabelText("Price adjustment")).toHaveValue(10);
    expect(screen.getByRole("button", { name: "Italian" })).toHaveClass("active");
    expect(screen.getByRole("img", { name: "Pizza Margherita 1" })).toHaveAttribute("src", "https://images.test/pizza.png");
  });

  it("saves the changes, keeping sizes, category and images", async () => {
    const { user, api } = renderForm({ "PUT /dishes/edit/dish-1": { status: 204 } });

    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Pizza Diavola");
    await user.click(screen.getByRole("button", { name: "Italian" }));
    await user.click(screen.getByRole("button", { name: "Vegan" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
    expect(api.calls("/dishes/edit/dish-1")[0].body).toMatchObject({
      name: "Pizza Diavola",
      dishSizes: dish.sizes,
      dishCategory: "Main Course",
      imageIds: ["image-1"],
      tagIds: ["tag-vg"],
    });
  });

  it("saves decimal prices and nutritional values", async () => {
    const { user, api } = renderForm({ "PUT /dishes/edit/dish-1": { status: 204 } });

    async function replace(label: string, value: string) {
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), value);
    }
    await replace("Base price amount", "29.99");
    await replace("Energy (Kcal)", "245.5");
    await replace("Carbohydrates (g)", "30.25");
    await replace("Of which sugars (g)", "4.1");
    await replace("Fats (g)", "9.75");
    await replace("Protein (g)", "12.3");
    await replace("Salt (g)", "0.85");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
    expect(api.calls("/dishes/edit/dish-1")[0].body).toMatchObject({
      basePriceAmount: 29.99,
      nutritionalInformation: {
        kcal: 245.5,
        gramsOfCarbohydrates: 30.25,
        gramsOfSugar: 4.1,
        gramsOfFat: 9.75,
        gramsOfProtein: 12.3,
        gramsOfSalt: 0.85,
      },
    });
  });

  it("sends no edit when a lower base price makes an existing size price negative", async () => {
    const { user, api } = renderForm({}, { ...dish, sizes: [{ name: "Small", priceAdded: -20, weight: 200 }] });
    const basePrice = screen.getByLabelText("Base price amount");
    await user.clear(basePrice);
    await user.type(basePrice, "19");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Size 1 must cost at least 0 after the price adjustment.")).toBeInTheDocument();
    expect(api.calls("/dishes/edit/dish-1")).toHaveLength(0);
  });

  it("shows invalid nutritional values and sends nothing", async () => {
    const { user, api } = renderForm();

    // Typing "-" alone is not a number, so set the whole value at once. The field's min
    // makes the browser's constraint check block a click on Submit, so submit the form
    // directly to reach the app's own validation behind it.
    fireEvent.change(screen.getByLabelText("Salt (g)"), { target: { value: "-1" } });
    fireEvent.submit(screen.getByRole("button", { name: "Submit" }).closest("form")!);
    await user.tab();

    expect(await screen.findByText("Salt field is invalid!")).toBeInTheDocument();
    expect(api.calls("/dishes/edit/dish-1")).toHaveLength(0);
  });

  it("retains size edits after validation and saves the corrected sizes", async () => {
    const { user, api } = renderForm({ "PUT /dishes/edit/dish-1": { status: 204 } });
    await user.clear(screen.getByLabelText("Size name"));
    await user.type(screen.getByLabelText("Size name"), "Family");
    await user.clear(screen.getByLabelText("Weight (g)"));
    await user.type(screen.getByLabelText("Weight (g)"), "800");
    await user.clear(screen.getByLabelText("Price adjustment"));
    await user.type(screen.getByLabelText("Price adjustment"), "15.5");
    await user.click(screen.getByRole("button", { name: "Add size" }));

    const added = within(screen.getByRole("group", { name: "Size 2" }));
    await user.type(added.getByLabelText("Size name"), "Family");
    await user.type(added.getByLabelText("Weight (g)"), "0");
    await user.clear(added.getByLabelText("Price adjustment"));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Size 2 needs a unique name.")).toBeInTheDocument();
    expect(screen.getByText("Size 2 needs a weight greater than 0 g.")).toBeInTheDocument();
    expect(screen.getByText(/Size 2 needs a price adjustment/)).toBeInTheDocument();
    expect(api.calls("/dishes/edit/dish-1")).toHaveLength(0);

    await user.click(added.getByRole("button", { name: "Remove size 2" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
    expect(api.calls("/dishes/edit/dish-1")[0].body).toMatchObject({
      dishSizes: [{ name: "Family", weight: 800, priceAdded: 15.5 }],
    });
  });

  it("saves a dish with only its base size after removing the last size", async () => {
    const { user, api } = renderForm({ "PUT /dishes/edit/dish-1": { status: 204 } });
    await user.click(screen.getByRole("button", { name: "Remove size 1" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
    expect(api.calls("/dishes/edit/dish-1")[0].body).toMatchObject({ dishSizes: [] });
  });

  it("shows the server's refusal", async () => {
    const { user } = renderForm({ "PUT /dishes/edit/dish-1": { status: 403, body: { detail: "Forbidden" } } });

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText(/Failed to update dish state: Forbidden/)).toBeInTheDocument();
  });
});
