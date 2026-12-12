import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeImage } from "../test/fixtures";
import { mockApi } from "../test/mockApi";
import { renderWithProviders } from "../test/render";
import ImageModal from "./ImageModal";

const pizza = makeImage({ id: "img-1", name: "Pizza" });
const pasta = makeImage({ id: "img-2", name: "Pasta", uri: "https://images.test/pasta.png" });

describe("ImageModal", () => {
  it("lets the user pick images and returns the selection", async () => {
    mockApi({ "GET /images/get-all": { body: [pizza, pasta] } });
    const extractedImages = vi.fn();
    const onClose = vi.fn();
    const { user } = renderWithProviders(
      <ImageModal isOpen onClose={onClose} extractedImages={extractedImages} />,
    );

    await user.click(await screen.findByRole("checkbox", { name: "Pasta" }));
    expect(screen.getByRole("checkbox", { name: "Pasta" })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(extractedImages).toHaveBeenCalledWith([pasta]);
    expect(onClose).toHaveBeenCalled();
  });

  it("starts from the images already chosen and lets the user unselect them", async () => {
    mockApi({ "GET /images/get-all": { body: [pizza, pasta] } });
    const extractedImages = vi.fn();
    const { user } = renderWithProviders(
      <ImageModal isOpen onClose={vi.fn()} preSelectedImageIds={["img-1"]} extractedImages={extractedImages} />,
    );

    const pizzaCard = await screen.findByRole("checkbox", { name: "Pizza" });
    expect(pizzaCard).toBeChecked();
    pizzaCard.focus();
    await user.keyboard(" ");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(extractedImages).toHaveBeenCalledWith([]);
  });

  it("shows the current dish's images and hides images belonging to other dishes", async () => {
    mockApi({ "GET /images/get-all": { body: [{ ...pizza, dishId: "a" }, { ...pasta, dishId: "b" }] } });
    renderWithProviders(<ImageModal isOpen dishId="a" onClose={vi.fn()} extractedImages={vi.fn()} />);

    expect(await screen.findByRole("checkbox", { name: "Pizza" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Pasta" })).not.toBeInTheDocument();
  });

  it("says when there are no images", async () => {
    mockApi({ "GET /images/get-all": { body: [] } });
    renderWithProviders(<ImageModal isOpen onClose={vi.fn()} extractedImages={vi.fn()} />);

    expect(await screen.findByText("No images available.")).toBeInTheDocument();
  });

  it("shows a load failure with a way to retry", async () => {
    const api = mockApi({ "GET /images/get-all": { status: 403, body: { detail: "Forbidden" } } });
    const { user } = renderWithProviders(<ImageModal isOpen onClose={vi.fn()} extractedImages={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the images");
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(api.calls("/images/get-all")).toHaveLength(2);
  });
});
