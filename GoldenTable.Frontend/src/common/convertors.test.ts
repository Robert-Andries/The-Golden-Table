import { describe, expect, it } from "vitest";
import { KCalToKJ, KJToKCal } from "./convertors";

describe("KCalToKJ", () => {
  it("converts kilocalories to kilojoules", () => {
    expect(KCalToKJ(100)).toBeCloseTo(418.4);
  });

  it("keeps zero as zero", () => {
    expect(KCalToKJ(0)).toBe(0);
  });
});

describe("KJToKCal", () => {
  it("converts kilojoules to kilocalories", () => {
    expect(KJToKCal(418.4)).toBeCloseTo(100);
  });

  it("undoes KCalToKJ", () => {
    expect(KJToKCal(KCalToKJ(250))).toBeCloseTo(250);
  });
});
