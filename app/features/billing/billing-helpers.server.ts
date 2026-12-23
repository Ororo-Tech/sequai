import type { OrganizationWithMembershipsAndSubscriptions } from "../onboarding/onboarding-helpers.server";
import type { Tier } from "./billing-constants";
import { priceLookupKeysByTierAndInterval } from "./billing-constants";
import type { PlanPrice } from "./billing-helpers";
import { getTierAndIntervalForLookupKey } from "./billing-helpers";
import type { BillingPageProps } from "./billing-page";
import type { CancelOrModifySubscriptionModalContentProps } from "./cancel-or-modify-subscription-modal-content";
import type { CreateSubscriptionModalContentProps } from "./create-subscription-modal-content";
import type { BillingPlan } from "~/generated/client";
import { SubscriptionStatus } from "~/generated/client";

const cancellableSubscriptionStatuses: SubscriptionStatus[] = [
  SubscriptionStatus.active,
  SubscriptionStatus.attention,
] as const;

/** A plan's price in major units (naira, not kobo) and its currency. */
export function getPlanPrice(plan: BillingPlan): PlanPrice {
  return { amount: plan.amountMinor / 100, currency: plan.currency };
}

export function mapSubscriptionDataToBillingPageProps({
  organization,
  now,
  trialPlan,
}: {
  organization: OrganizationWithMembershipsAndSubscriptions;
  now: Date;
  /** The plan the trial is on, once it ends: shown as the trial's price. */
  trialPlan?: BillingPlan;
}): Omit<BillingPageProps, "createSubscriptionModalProps"> {
  const subscription = organization.subscriptions[0];

  if (!subscription) {
    const trialPrice = trialPlan ? getPlanPrice(trialPlan) : undefined;
    return {
      billingEmail: organization.billingEmail,
      cancelAtPeriodEnd: false,
      cancelOrModifySubscriptionModalProps: {
        canCancelSubscription: false,
        currentTier: "high",
        currentTierInterval: "monthly",
      },
      currency: trialPrice?.currency.toUpperCase() ?? "NGN",
      currentInterval: "monthly",
      currentPeriodEnd: organization.trialEnd,
      currentPrice: trialPrice?.amount ?? null,
      currentSeats: organization._count.memberships,
      currentTier: "high",
      isEnterprisePlan: false,
      isOnFreeTrial: true,
      maxSeats: trialPlan?.maxSeats ?? 25,
      organizationSlug: organization.slug,
      subscriptionStatus: "active",
    };
  }

  const { plan } = subscription;
  const currentPeriodEnd = subscription.currentPeriodEnd;
  const currentSeats = organization._count.memberships;
  const { tier, interval } = getTierAndIntervalForLookupKey(plan.lookupKey);
  const cancelAtPeriodEnd = subscription.status === "non_renewing";

  // A subscription that won't renew stays active until the period it paid for
  // runs out.
  let subscriptionStatus: "active" | "inactive" | "paused";
  if (cancelAtPeriodEnd && now > currentPeriodEnd) {
    subscriptionStatus = "paused";
  } else if (
    subscription.status === "active" ||
    subscription.status === "non_renewing" ||
    subscription.status === "attention"
  ) {
    subscriptionStatus = "active";
  } else {
    subscriptionStatus = "inactive";
  }

  const cancelOrModifySubscriptionModalProps: CancelOrModifySubscriptionModalContentProps =
    {
      canCancelSubscription: cancellableSubscriptionStatuses.includes(
        subscription.status,
      ),
      currentTier: tier,
      currentTierInterval: interval,
    };

  return {
    billingEmail: organization.billingEmail,
    cancelAtPeriodEnd,
    cancelOrModifySubscriptionModalProps,
    currency: plan.currency.toUpperCase(),
    currentInterval: interval,
    currentPeriodEnd,
    currentPrice: plan.amountMinor / 100,
    currentSeats,
    currentTier: tier,
    isEnterprisePlan: false,
    isOnFreeTrial: false,
    maxSeats: plan.maxSeats,
    organizationSlug: organization.slug,
    paymentFailed: subscription.status === "attention",
    subscriptionStatus,
  };
}

/**
 * Extracts the base URL from a request URL.
 *
 * @param requestUrl - The request URL.
 * @returns The base URL.
 */
export const extractBaseUrl = (url: URL) =>
  `${process.env.NODE_ENV === "production" ? "https:" : "http:"}//${url.host}`;

export function getCreateSubscriptionModalProps(
  organization: OrganizationWithMembershipsAndSubscriptions,
  plans: BillingPlan[],
): { createSubscriptionModalProps: CreateSubscriptionModalContentProps } {
  const seatsOf = (tier: Tier) =>
    plans.find(({ lookupKey }) =>
      (
        Object.values(priceLookupKeysByTierAndInterval[tier]) as string[]
      ).includes(lookupKey),
    )?.maxSeats ?? 0;

  return {
    createSubscriptionModalProps: {
      currentSeats: organization._count.memberships,
      planLimits: { high: seatsOf("high"), mid: seatsOf("mid") },
      prices: planPricesFromPlans(plans),
    },
  };
}

/** Each plan's price by lookup key, in major units of the plan's currency. */
export function planPricesFromPlans(plans: BillingPlan[]) {
  const prices: Record<string, PlanPrice> = {};
  for (const plan of plans) {
    if (!plan.active) continue;
    prices[plan.lookupKey] = getPlanPrice(plan);
  }
  return prices;
}
