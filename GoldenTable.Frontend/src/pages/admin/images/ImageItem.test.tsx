import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ImagePermissions, Permissions } from "../../../auth/permissions";
import { makeImage } from "../../../test/fixtures";
import { fakeAuth, renderWithProviders } from "../../../test/render";
import ImageItem from "./ImageItem";

describe("ImageItem", () => {
  it("shows the image, its name and description", () => {
    renderWithProviders(<ImageItem image={makeImage()} onDelete={vi.fn()} onModify={vi.fn()} />);

    expect(screen.getByRole("img", { name: "Pizza" })).toHaveAttribute("src", "https://images.test/pizza.png");
    expect(screen.getByRole("heading", { name: "Pizza" })).toBeInTheDocument();
    expect(screen.getByText("A pizza fresh from the oven")).toBeInTheDocument();
  });

  it("falls back to a placeholder for an invalid URI", () => {
    renderWithProviders(<ImageItem image={makeImage({ uri: "not a uri" })} onDelete={vi.fn()} onModify={vi.fn()} />);

    expect(screen.getByRole("img")).toHaveAttribute("src", expect.stringContaining("default-placeholder-food"));
  });

  it("reports which image to modify or delete", async () => {
    const onDelete = vi.fn();
    const onModify = vi.fn();
    const { user } = renderWithProviders(<ImageItem image={makeImage()} onDelete={onDelete} onModify={onModify} />, {
      auth: fakeAuth({ permissions: ImagePermissions }),
    });

    await user.click(screen.getByRole("button", { name: "Modify" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(onModify).toHaveBeenCalledWith("image-1");
    expect(onDelete).toHaveBeenCalledWith("image-1");
  });

  it("offers only the actions the user holds the permission for", () => {
    renderWithProviders(<ImageItem image={makeImage()} onDelete={vi.fn()} onModify={vi.fn()} />, {
      auth: fakeAuth({ permissions: [Permissions.DeleteImage] }),
    });

    expect(screen.queryByRole("button", { name: "Modify" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });
});
