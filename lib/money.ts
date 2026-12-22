import type { Currency } from "./schemas";

/** Whole amounts only: strips separators so "5.000.000" and "5,000,000" both read as 5000000. */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/[^\d]/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return Number.isFinite(value) ? value : null;
}

export function formatMoney(value: number, currency: Currency): string {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

export function formatRange(low: number | null, high: number | null, currency: Currency): string | null {
  if (low === null && high === null) return null;
  if (low !== null && high !== null && low !== high) {
    return `${formatMoney(low, currency)}–${formatMoney(high, currency).replace(/^[^\d]+/, "")}`;
  }
  return formatMoney((low ?? high) as number, currency);
}
