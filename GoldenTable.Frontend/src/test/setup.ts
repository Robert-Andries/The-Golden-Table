import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import queryClient from "../communication/common/queryClient";

// Modal portals into #modal, which index.html provides in the real app
const modalRoot = document.createElement("div");
modalRoot.id = "modal";
document.body.appendChild(modalRoot);

afterEach(() => {
  cleanup();
  // Form actions and invalidateCatalog use the app-wide client, so it is shared by every test
  queryClient.clear();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
