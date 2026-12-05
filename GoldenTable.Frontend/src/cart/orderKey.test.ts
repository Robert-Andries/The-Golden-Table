import { describe, expect, it, vi } from "vitest";
import { forgetOrderKey, getOrderKey } from "./orderKey";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("orderKey", () => {
  it("creates a UUID and returns the same one until it is forgotten", () => {
    const key = getOrderKey();

    expect(key).toMatch(UUID);
    expect(getOrderKey()).toBe(key);
    expect(localStorage.getItem("goldentable-order-key")).toBe(key);
  });

  it("starts a new key once the old one is forgotten", () => {
    const key = getOrderKey();

    forgetOrderKey();

    expect(localStorage.getItem("goldentable-order-key")).toBeNull();
    expect(getOrderKey()).not.toBe(key);
  });

  it("still creates a UUID where randomUUID is missing, as on plain HTTP", () => {
    const realCrypto = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: realCrypto.getRandomValues.bind(realCrypto) });

    expect(getOrderKey()).toMatch(UUID);
  });
});
