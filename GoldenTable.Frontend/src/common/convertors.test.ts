import { describe, expect, it } from "vitest";
import { KCalToKJ, KJToKCal, roundForDisplay } from "./convertors";

describe("roundForDisplay", () => {
  it("drops the float noise of 32-bit values", () => {
    expect(roundForDisplay(52.300003)).toBe(52.3);
  });

  it("keeps whole numbers whole", () => {
    expect(roundForDisplay(1046)).toBe(1046);
  });

  it("rounds to two decimals by default", () => {
    expect(roundForDisplay(9.756)).toBe(9.76);
  });

  it("rounds to the requested number of decimals", () => {
    expect(roundForDisplay(418.44, 1)).toBe(418.4);
    expect(roundForDisplay(418.6, 0)).toBe(419);
  });
});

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
