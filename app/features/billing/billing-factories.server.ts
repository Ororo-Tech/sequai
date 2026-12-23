import { faker } from "@faker-js/faker";
import { createId } from "@paralleldrive/cuid2";

import { allLookupKeys, allTiers, planCatalog } from "./billing-constants";
import { getTierAndIntervalForLookupKey } from "./billing-helpers";
import type { BillingPlan, Subscription } from "~/generated/client";
import type { DeepPartial, Factory } from "~/utils/types";

export const getRandomTier = () => faker.helpers.arrayElement(allTiers);
export const getRandomLookupKey = () =>
  faker.helpers.arrayElement(allLookupKeys);

/** The plan in the catalog with this lookup key. */
export function getCatalogPlan(lookupKey: string) {
  const plan = planCatalog.find((entry) => entry.lookupKey === lookupKey);
  if (!plan) {
    throw new Error(`No plan in the catalog has the lookup key ${lookupKey}`);
  }
  return plan;
}

/* Base factories */

/**
 * Creates a plan with populated values. The price and seat cap come from the
 * catalog, so a plan made for a lookup key looks like the real one.
 */
export const createPopulatedBillingPlan: Factory<BillingPlan> = ({
  id = createId(),
  lookupKey = getRandomLookupKey(),
  paystackPlanCode = `PLN_${createId()}`,
  active = true,
  currency = "NGN",
  ...overrides
} = {}) => {
  const catalogPlan = getCatalogPlan(lookupKey);
  return {
    active,
    amountMinor: overrides.amountMinor ?? catalogPlan.amountMajor * 100,
    currency,
    id,
    interval:
      overrides.interval ?? getTierAndIntervalForLookupKey(lookupKey).interval,
    lookupKey,
    maxSeats: overrides.maxSeats ?? catalogPlan.maxSeats,
    name: overrides.name ?? catalogPlan.name,
    paystackPlanCode,
  };
};

/**
 * Creates a subscription with populated values. It belongs to nobody yet:
 * pass `organizationId` and `planId` to attach it.
 */
export const createPopulatedSubscription: Factory<Subscription> = ({
  id = `SUB_${createId()}`,
  emailToken = createId(),
  organizationId = createId(),
  purchasedById = null,
  planId = createId(),
  customerCode = `CUS_${createId()}`,
  customerEmail = faker.internet.email(),
  created = faker.date.recent({ days: 10 }),
  status = "active",
  currentPeriodStart = faker.date.recent({ days: 10 }),
  currentPeriodEnd = faker.date.soon({ days: 20 }),
} = {}) => ({
  created,
  currentPeriodEnd,
  currentPeriodStart,
  customerCode,
  customerEmail,
  emailToken,
  id,
  organizationId,
  planId,
  purchasedById,
  status,
});

/* Compound factories */

export type SubscriptionWithPlan = Subscription & { plan: BillingPlan };

/**
 * Creates a subscription with the plan it's for. The subscription's `planId`
 * always points at the plan.
 */
export function createPopulatedSubscriptionWithPlan(
  overrides: DeepPartial<SubscriptionWithPlan> = {},
): SubscriptionWithPlan {
  const { plan: planOverrides = {}, ...subscriptionOverrides } = overrides;
  const plan = createPopulatedBillingPlan(planOverrides);
  const subscription = createPopulatedSubscription({
    ...subscriptionOverrides,
    planId: plan.id,
  });
  return { ...subscription, plan };
}
