import { validCurrencies } from "./constants";

export function isGreaterThan0(number: number | null): boolean {
  if (number === null) return false;
  return number > 0;
}

export function isGreaterOrEqualTo0(number: number | null): boolean {
  if (number === null) return false;
  return number >= 0;
}

export function hasMinLength(text: string | null, length: number): boolean {
  if (text === null) return false;
  return text.trim().length >= length;
}

export function isValidCurrency(currency: string | null): boolean {
  if (currency === null) return false;
  return validCurrencies.includes(currency);
}

export function isStringArray(obj: unknown): obj is string[] {
  return Array.isArray(obj) && obj.every((item) => typeof item === "string");
}

export function isValidUri(uri: string | null | undefined): boolean {
  if (uri === undefined || uri === null) return false;
  try {
    new URL(uri);
    return true;
  } catch {
    return false;
  }
}