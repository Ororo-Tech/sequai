import { describe, expect, test } from "vitest";

import {
  createOrganizationWithMembershipsAndSubscriptions,
  createPopulatedOrganization,
} from "../organizations/organizations-factories.server";
import { priceLookupKeysByTierAndInterval } from "./billing-constants";
import {
  createPopulatedBillingPlan,
  createPopulatedSubscriptionWithPlan,
} from "./billing-factories.server";
import {
  extractBaseUrl,
  getCreateSubscriptionModalProps,
  mapSubscriptionDataToBillingPageProps,
  planPricesFromPlans,
} from "./billing-helpers.server";
import type { BillingPageProps } from "./billing-page";

const midMonthly = priceLookupKeysByTierAndInterval.mid.monthly;

describe("mapSubscriptionDataToBillingPageProps()", () => {
  test("given: an active paid monthly plan, should: return the plan's price and seat cap", () => {
    const now = new Date("2025-06-01T00:00:00.000Z");
    const subscription = createPopulatedSubscriptionWithPlan({
      currentPeriodEnd: new Date("2025-06-14T00:00:00.000Z"),
      plan: {
        amountMinor: 1_500_000,
        currency: "NGN",
        lookupKey: midMonthly,
        maxSeats: 10,
      },
      status: "active",
    });
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      memberCount: 4,
      subscriptions: [subscription],
    });

    const actual = mapSubscriptionDataToBillingPageProps({
      now,
      organization,
    });
    const expected: Omit<BillingPageProps, "createSubscriptionModalProps"> = {
      billingEmail: organization.billingEmail,
      cancelAtPeriodEnd: false,
      cancelOrModifySubscriptionModalProps: {
        canCancelSubscription: true,
        currentTier: "mid",
        currentTierInterval: "monthly",
      },
      currency: "NGN",
      currentInterval: "monthly",
      currentPeriodEnd: new Date("2025-06-14T00:00:00.000Z"),
      currentPrice: 15_000,
      currentSeats: 4,
      currentTier: "mid",
      isEnterprisePlan: false,
      isOnFreeTrial: false,
      maxSeats: 10,
      organizationSlug: organization.slug,
      paymentFailed: false,
      subscriptionStatus: "active",
    };

    expect(actual).toEqual(expected);
  });

  test('given: a subscription that won\'t renew but is paid up, should: mark status "active" and not offer to cancel it', () => {
    const now = new Date("2025-06-10T00:00:00.000Z");
    const subscription = createPopulatedSubscriptionWithPlan({
      currentPeriodEnd: new Date("2025-06-30T00:00:00.000Z"),
      plan: {
        lookupKey: priceLookupKeysByTierAndInterval.high.monthly,
        maxSeats: 25,
      },
      status: "non_renewing",
    });
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      memberCount: 8,
      subscriptions: [subscription],
    });

    const actual = mapSubscriptionDataToBillingPageProps({
      now,
      organization,
    });

    expect(actual).toMatchObject({
      cancelAtPeriodEnd: true,
      cancelOrModifySubscriptionModalProps: {
        canCancelSubscription: false,
        currentTier: "high",
      },
      subscriptionStatus: "active",
    });
  });

  test('given: a subscription that won\'t renew and whose period has ended, should: mark status "paused"', () => {
    const now = new Date("2025-07-01T00:00:00.000Z");
    const subscription = createPopulatedSubscriptionWithPlan({
      currentPeriodEnd: new Date("2025-06-30T00:00:00.000Z"),
      status: "non_renewing",
    });
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      subscriptions: [subscription],
    });

    const actual = mapSubscriptionDataToBillingPageProps({
      now,
      organization,
    });

    expect(actual.subscriptionStatus).toEqual("paused");
  });

  test('given: a cancelled subscription, should: mark status "inactive" and not offer to cancel it', () => {
    const now = new Date("2025-06-10T00:00:00.000Z");
    const subscription = createPopulatedSubscriptionWithPlan({
      status: "cancelled",
    });
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      subscriptions: [subscription],
    });

    const actual = mapSubscriptionDataToBillingPageProps({
      now,
      organization,
    });

    expect(actual.subscriptionStatus).toEqual("inactive");
    expect(
      actual.cancelOrModifySubscriptionModalProps.canCancelSubscription,
    ).toEqual(false);
  });

  test("given: a subscription whose last payment failed, should: stay active and flag the failed payment", () => {
    const now = new Date("2025-06-10T00:00:00.000Z");
    const subscription = createPopulatedSubscriptionWithPlan({
      status: "attention",
    });
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      subscriptions: [subscription],
    });

    const actual = mapSubscriptionDataToBillingPageProps({
      now,
      organization,
    });

    expect(actual).toMatchObject({
      paymentFailed: true,
      subscriptionStatus: "active",
    });
    expect(
      actual.cancelOrModifySubscriptionModalProps.canCancelSubscription,
    ).toEqual(true);
  });

  test("given: an organization on a free trial and no plan to price it, should: return the trial props without a price", () => {
    const now = new Date("2025-06-01T00:00:00.000Z");
    const trialOrganization = createPopulatedOrganization({
      trialEnd: new Date("2025-06-10T00:00:00.000Z"),
    });
    const organization = {
      ...createOrganizationWithMembershipsAndSubscriptions({
        memberCount: 2,
        organization: trialOrganization,
        subscriptions: [],
      }),
    };

    const actual = mapSubscriptionDataToBillingPageProps({
      now,
      organization,
    });

    expect(actual).toEqual({
      billingEmail: organization.billingEmail,
      cancelAtPeriodEnd: false,
      cancelOrModifySubscriptionModalProps: {
        canCancelSubscription: false,
        currentTier: "high",
        currentTierInterval: "monthly",
      },
      currency: "NGN",
      currentInterval: "monthly",
      currentPeriodEnd: new Date("2025-06-10T00:00:00.000Z"),
      currentPrice: null,
      currentSeats: 2,
      currentTier: "high",
      isEnterprisePlan: false,
      isOnFreeTrial: true,
      maxSeats: 25,
      organizationSlug: organization.slug,
      subscriptionStatus: "active",
    });
  });

  test("given: an organization on a free trial and the plan it will be on, should: show that plan's price and seat cap", () => {
    const now = new Date("2025-06-01T00:00:00.000Z");
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      memberCount: 2,
      subscriptions: [],
    });
    const trialPlan = createPopulatedBillingPlan({
      amountMinor: 3_000_000,
      currency: "NGN",
      lookupKey: priceLookupKeysByTierAndInterval.high.monthly,
      maxSeats: 25,
    });

    const actual = mapSubscriptionDataToBillingPageProps({
      now,
      organization,
      trialPlan,
    });

    expect(actual).toMatchObject({
      currency: "NGN",
      currentPrice: 30_000,
      isOnFreeTrial: true,
      maxSeats: 25,
    });
  });
});

describe("extractBaseUrl()", () => {
  test("given: a request URL, should: return the base URL", () => {
    const url = new URL("https://example.com/some/path?query=param");

    const actual = extractBaseUrl(url);
    const expected = "http://example.com";

    expect(actual).toEqual(expected);
  });
});

describe("getCreateSubscriptionModalProps()", () => {
  test("given: an organization and the plans, should: compute the seat caps per tier and the prices", () => {
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      memberCount: 3,
      subscriptions: [],
    });
    const plans = [
      priceLookupKeysByTierAndInterval.low.monthly,
      priceLookupKeysByTierAndInterval.low.annual,
      priceLookupKeysByTierAndInterval.mid.monthly,
      priceLookupKeysByTierAndInterval.high.monthly,
    ].map((lookupKey) => createPopulatedBillingPlan({ lookupKey }));

    const actual = getCreateSubscriptionModalProps(organization, plans);

    expect(actual).toEqual({
      createSubscriptionModalProps: {
        currentSeats: 3,
        planLimits: { high: 25, low: 1, mid: 5 },
        prices: {
          [priceLookupKeysByTierAndInterval.low.annual]: {
            amount: 50_000,
            currency: "NGN",
          },
          [priceLookupKeysByTierAndInterval.low.monthly]: {
            amount: 5000,
            currency: "NGN",
          },
          [priceLookupKeysByTierAndInterval.mid.monthly]: {
            amount: 10_000,
            currency: "NGN",
          },
          [priceLookupKeysByTierAndInterval.high.monthly]: {
            amount: 25_000,
            currency: "NGN",
          },
        },
      },
    });
  });

  test("given: no plans, should: default every seat cap to 0 and have no prices", () => {
    const organization = createOrganizationWithMembershipsAndSubscriptions({
      memberCount: 1,
      subscriptions: [],
    });

    const actual = getCreateSubscriptionModalProps(organization, []);

    expect(actual).toEqual({
      createSubscriptionModalProps: {
        currentSeats: 1,
        planLimits: { high: 0, low: 0, mid: 0 },
        prices: {},
      },
    });
  });
});

describe("planPricesFromPlans()", () => {
  test("given: active and inactive plans, should: price the active ones in major units and leave the inactive ones out", () => {
    const plans = [
      createPopulatedBillingPlan({
        amountMinor: 1_250_050,
        currency: "NGN",
        lookupKey: priceLookupKeysByTierAndInterval.mid.monthly,
      }),
      createPopulatedBillingPlan({
        active: false,
        lookupKey: priceLookupKeysByTierAndInterval.mid.annual,
      }),
    ];

    const actual = planPricesFromPlans(plans);

    expect(actual).toEqual({
      [priceLookupKeysByTierAndInterval.mid.monthly]: {
        amount: 12_500.5,
        currency: "NGN",
      },
    });
  });
});
