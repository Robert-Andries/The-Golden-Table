export function KCalToKJ(kcal: number): number {
  return kcal * 4.184;
}

export function KJToKCal(kJ: number): number {
  return kJ / 4.184;
}

/**
 * Rounds a value for display, dropping trailing zeros: 52.300003 -> 52.3, 1046 -> 1046.
 * Nutritional values come back as 32-bit floats, so decimals carry float noise.
 */
export function roundForDisplay(value: number, fractionDigits = 2): number {
  return Number(value.toFixed(fractionDigits));
}
