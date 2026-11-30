import { describe, expect, it } from "vitest";
import { makeDish } from "../test/fixtures";
import searchDish from "./searchDish";

const pizza = makeDish({ id: "pizza", name: "Pizza", description: "Cheesy", category: "Main Course", tags: ["Italian"] });
const tiramisu = makeDish({ id: "tiramisu", name: "Tiramisu", description: "Coffee cream", category: "Dessert", tags: [] });
const dishes = [pizza, tiramisu];

const ids = (term: string) => searchDish(dishes, term).map((d) => d.id);

describe("searchDish", () => {
  it("returns every dish for an empty term", () => {
    expect(ids("")).toEqual(["pizza", "tiramisu"]);
  });

  it("matches the name, description and tags, ignoring case", () => {
    expect(ids("PIZ")).toEqual(["pizza"]);
    expect(ids("coffee")).toEqual(["tiramisu"]);
    expect(ids("italian")).toEqual(["pizza"]);
  });

  it("matches the category whatever the case of the term", () => {
    expect(ids("dessert")).toEqual(["tiramisu"]);
    expect(ids("Dessert")).toEqual(["tiramisu"]);
    expect(ids("MAIN COURSE")).toEqual(["pizza"]);
  });

  it("lists a dish once even when several fields match", () => {
    expect(ids("i")).toEqual(["pizza", "tiramisu"]);
  });

  it("returns nothing when no field matches", () => {
    expect(ids("sushi")).toEqual([]);
  });
});
