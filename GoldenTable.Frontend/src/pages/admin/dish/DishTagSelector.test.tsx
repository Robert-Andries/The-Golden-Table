import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeTag } from "../../../test/fixtures";
import DishTagSelector from "./DishTagSelector";

const tags = [makeTag({ id: "t1", value: "Italian" }), makeTag({ id: "t2", value: "Vegan" })];

describe("DishTagSelector", () => {
  it("shows every tag and marks the active ones", () => {
    render(<DishTagSelector tagData={tags} activeTags={["Vegan"]} onTagClick={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Italian" })).not.toHaveClass("active");
    expect(screen.getByRole("button", { name: "Vegan" })).toHaveClass("active");
  });

  it("reports the clicked tag", async () => {
    const user = userEvent.setup();
    const onTagClick = vi.fn();
    render(<DishTagSelector tagData={tags} activeTags={[]} onTagClick={onTagClick} />);

    await user.click(screen.getByRole("button", { name: "Italian" }));

    expect(onTagClick).toHaveBeenCalledWith("Italian");
  });
});
