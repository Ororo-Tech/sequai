// src/billing-helpers.ts
import type { Interval, Tier } from "./billing-constants";
import { priceLookupKeysByTierAndInterval } from "./billing-constants";

/**
 * Given one of your lookup‐keys (e.g. 'monthly_hobby_planv2'),
 * returns its associated tier and interval, or throws if the key is not found.
 *
 * @param lookupKey - The lookup key to look up.
 * @returns An object with `tier` and `interval`.
 * @throws If no entry matches the given `lookupKey`.
 */
export function getTierAndIntervalForLookupKey(lookupKey: string): {
  tier: Tier;
  interval: Interval;
} {
  for (const [tier, intervals] of Object.entries(
    priceLookupKeysByTierAndInterval,
  ) as [Tier, (typeof priceLookupKeysByTierAndInterval)[Tier]][]) {
    for (const [interval, key] of Object.entries(intervals) as [
      Interval,
      string,
    ][]) {
      if (key === lookupKey) {
        return { interval, tier };
      }
    }
  }

  throw new Error(`Invalid lookup key: ${lookupKey}`);
}

/** A plan's price: the amount in major units and its currency. */
export type PlanPrice = { amount: number; currency: string };

/** Plan prices by lookup key. A plan that hasn't been synced has no entry. */
export type PlanPrices = Record<string, PlanPrice | undefined>;

/**
 * Formats a plan price for display in its own currency (for example
 * "₦25,000" or "$30"), with whole amounts shown without decimals.
 */
export function formatBillingAmount(
  amount: number,
  currency: string,
  locale: string,
) {
  return new Intl.NumberFormat(locale, {
    currency: currency.toUpperCase(),
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    style: "currency",
  }).format(amount);
}
