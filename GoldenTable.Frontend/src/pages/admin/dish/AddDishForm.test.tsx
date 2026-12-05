import { screen, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { makeImage, makeTag } from "../../../test/fixtures";
import { mockApi, type RecordedRequest, type Routes } from "../../../test/mockApi";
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
    const { user, api } = renderForm({ "POST /dishes/create": { status: 201, body: { id: "dish-1" } } });
    await fillValidDish(user);
    await user.click(screen.getByRole("button", { name: "Vegan" }));
    await user.click(screen.getByRole("button", { name: "Select Images" }));
    await user.click(await screen.findByRole("checkbox", { name: "Pizza" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("img", { name: "Selected dish 1" })).toHaveAttribute("src", makeImage().uri);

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

  it("creates multiple sizes with weights and price adjustments", async () => {
    const { user, api } = renderForm({ "POST /dishes/create": { status: 201, body: { id: "dish-1" } } });
    await fillValidDish(user);
    await user.click(screen.getByRole("button", { name: "Add size" }));
    await user.click(screen.getByRole("button", { name: "Add size" }));

    const regular = within(screen.getByRole("group", { name: "Size 1" }));
    await user.type(regular.getByLabelText("Size name"), "Regular");
    await user.type(regular.getByLabelText("Weight (g)"), "350");
    const small = within(screen.getByRole("group", { name: "Size 2" }));
    await user.type(small.getByLabelText("Size name"), "Small");
    await user.type(small.getByLabelText("Weight (g)"), "210.5");
    await user.clear(small.getByLabelText("Price adjustment"));
    await user.type(small.getByLabelText("Price adjustment"), "-3.5");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
    expect(api.calls("/dishes/create")[0].body).toMatchObject({
      dishSizes: [
        { name: "Regular", weight: 350, priceAdded: 0 },
        { name: "Small", weight: 210.5, priceAdded: -3.5 },
      ],
    });
  });

  it("blocks a negative size price and accepts a corrected price of zero", async () => {
    const { user, api } = renderForm({ "POST /dishes/create": { status: 201, body: { id: "dish-1" } } });
    await fillValidDish(user);
    await user.click(screen.getByRole("button", { name: "Add size" }));
    await user.type(screen.getByLabelText("Size name"), "Small");
    await user.type(screen.getByLabelText("Weight (g)"), "200");
    const adjustment = screen.getByLabelText("Price adjustment");
    await user.clear(adjustment);
    await user.type(adjustment, "-42.01");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Size 1 must cost at least 0 after the price adjustment.")).toBeInTheDocument();
    expect(api.calls("/dishes/create")).toHaveLength(0);

    await user.clear(adjustment);
    await user.type(adjustment, "-42");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
    expect(api.calls("/dishes/create")[0].body).toMatchObject({
      basePriceAmount: 42, dishSizes: [{ name: "Small", priceAdded: -42, weight: 200 }],
    });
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

  describe("creating the same dish twice", () => {
    const keyOf = (request: RecordedRequest) => request.headers.get("Idempotency-Key");
    const alreadyCreated = {
      status: 422,
      body: { title: "DishErrors.AlreadyCreated", detail: "Already created", dish: { id: "dish-1", name: "Lasagn" } },
    };

    it("sends the same key again when the first submit got no answer", async () => {
      let tries = 0;
      const { user, api } = renderForm({
        "POST /dishes/create": () => (++tries === 1 ? { networkError: true } : { status: 201, body: { id: "dish-1" } }),
      });
      await fillValidDish(user);
      await user.click(screen.getByRole("button", { name: "Submit" }));
      expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Submit" }));

      expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
      const [first, second] = api.calls("/dishes/create");
      expect(keyOf(first)).toMatch(/^[0-9a-f-]{36}$/);
      expect(keyOf(second)).toBe(keyOf(first));
    });

    it("uses a new key each time the form is opened", async () => {
      const first = renderForm({ "POST /dishes/create": { networkError: true } });
      await fillValidDish(first.user);
      await first.user.click(screen.getByRole("button", { name: "Submit" }));
      await screen.findByText(/Could not reach the server/);
      const firstKey = keyOf(first.api.calls("/dishes/create")[0]);
      first.unmount();

      const second = renderForm({ "POST /dishes/create": { status: 201, body: { id: "dish-2" } } });
      await fillValidDish(second.user);
      await second.user.click(screen.getByRole("button", { name: "Submit" }));

      await screen.findByText("Admin dashboard");
      expect(keyOf(second.api.calls("/dishes/create")[0])).not.toBe(firstKey);
    });

    it("saves the form to the dish the key already created", async () => {
      const { user, api } = renderForm({
        "POST /dishes/create": alreadyCreated,
        "PUT /dishes/edit/dish-1": { status: 204 },
      });
      await fillValidDish(user);

      await user.click(screen.getByRole("button", { name: "Submit" }));

      expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
      expect(api.calls("/dishes/edit/dish-1")[0].body).toEqual(api.calls("/dishes/create")[0].body);
      expect(api.calls("/dishes/create")).toHaveLength(1);
    });

    it("keeps the form and says why when the changes can't be saved to the dish", async () => {
      const { user } = renderForm({
        "POST /dishes/create": alreadyCreated,
        "PUT /dishes/edit/dish-1": { status: 400, body: { detail: "The provided dish already exists." } },
      });
      await fillValidDish(user);

      await user.click(screen.getByRole("button", { name: "Submit" }));

      expect(
        await screen.findByText(/This dish was already created, but your latest changes could not be saved to it/),
      ).toHaveTextContent("The provided dish already exists.");
      expect(screen.getByLabelText("Name")).toHaveValue("Lasagna");
    });
  });
});
