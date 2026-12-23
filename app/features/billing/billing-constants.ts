export const CANCEL_SUBSCRIPTION_INTENT = "cancelSubscription";
export const OPEN_CHECKOUT_SESSION_INTENT = "openCheckoutSession";
export const RESUME_SUBSCRIPTION_INTENT = "resumeSubscription";
export const SWITCH_SUBSCRIPTION_INTENT = "switchSubscription";
export const UPDATE_BILLING_EMAIL_INTENT = "updateBillingEmail";
export const MANAGE_PAYMENT_METHOD_INTENT = "managePaymentMethod";

export const priceLookupKeysByTierAndInterval = {
  high: {
    annual: "annual_business_planv2",
    monthly: "monthly_business_planv2",
  },
  low: {
    annual: "annual_hobby_planv2",
    monthly: "monthly_hobby_planv2",
  },
  mid: {
    annual: "annual_startup_planv2",
    monthly: "monthly_startup_planv2",
  },
} as const;

export type Tier = keyof typeof priceLookupKeysByTierAndInterval;
export type Interval = keyof (typeof priceLookupKeysByTierAndInterval)[Tier];

export const monthlyLookupKeys = [
  priceLookupKeysByTierAndInterval.low.monthly,
  priceLookupKeysByTierAndInterval.mid.monthly,
  priceLookupKeysByTierAndInterval.high.monthly,
] as const;

export const annualLookupKeys = [
  priceLookupKeysByTierAndInterval.low.annual,
  priceLookupKeysByTierAndInterval.mid.annual,
  priceLookupKeysByTierAndInterval.high.annual,
] as const;

export const allLookupKeys = [
  ...monthlyLookupKeys,
  ...annualLookupKeys,
] as const;

export type LookupKey = (typeof allLookupKeys)[number];

export const allTiers = ["low", "mid", "high"] as const;

/** Plans are charged in one currency. */
export const BILLING_CURRENCY = "NGN";

/**
 * The plans on sale. `npm run billing:sync-plans` makes any that are missing on
 * Paystack, then keeps the `BillingPlan` table in step with Paystack. Prices
 * are only used when a plan is first made; after that the price on Paystack
 * wins.
 */
export const planCatalog = [
  {
    amountMajor: 5000,
    interval: "monthly",
    lookupKey: priceLookupKeysByTierAndInterval.low.monthly,
    maxSeats: 1,
    name: "Hobby (monthly)",
  },
  {
    amountMajor: 50_000,
    interval: "annual",
    lookupKey: priceLookupKeysByTierAndInterval.low.annual,
    maxSeats: 1,
    name: "Hobby (annual)",
  },
  {
    amountMajor: 15_000,
    interval: "monthly",
    lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
    maxSeats: 5,
    name: "Startup (monthly)",
  },
  {
    amountMajor: 150_000,
    interval: "annual",
    lookupKey: priceLookupKeysByTierAndInterval.mid.annual,
    maxSeats: 5,
    name: "Startup (annual)",
  },
  {
    amountMajor: 30_000,
    interval: "monthly",
    lookupKey: priceLookupKeysByTierAndInterval.high.monthly,
    maxSeats: 25,
    name: "Business (monthly)",
  },
  {
    amountMajor: 300_000,
    interval: "annual",
    lookupKey: priceLookupKeysByTierAndInterval.high.annual,
    maxSeats: 25,
    name: "Business (annual)",
  },
] as const;
