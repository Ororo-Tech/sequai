/**
 * What an organization may do on its current plan. There is no free plan row:
 * an organization is on the free plan when it has no subscription, its free
 * trial is over, or its subscription has ended.
 */
export type Entitlements = {
  /** Whether the assistant is available. */
  assistant: boolean;
  /** Documents that may be issued in a calendar month; `null` for no limit. */
  documentsPerMonth: number | null;
  isFree: boolean;
  maxSeats: number;
};

/** The limits of the free plan. Change them here. */
export const FREE_PLAN_ENTITLEMENTS = {
  assistant: false,
  documentsPerMonth: 5,
  isFree: true,
  maxSeats: 1,
} as const satisfies Entitlements;

/** Seats during the free trial, which gives the top plan's features. */
export const TRIAL_MAX_SEATS = 25;

type SubscriptionForEntitlements = {
  currentPeriodEnd: Date;
  plan: { maxSeats: number };
  status: "active" | "attention" | "cancelled" | "non_renewing";
};

/**
 * Works out the plan an organization is on right now.
 *
 * - A live subscription gives its plan's seats and everything else.
 * - A subscription that won't renew still counts until its period ends.
 * - Without a subscription, the free trial gives the top plan.
 * - Otherwise it is the free plan.
 */
export function getEntitlements({
  now = new Date(),
  subscription,
  trialEnd,
}: {
  now?: Date;
  /** The organization's latest subscription, if any. */
  subscription?: SubscriptionForEntitlements | null;
  trialEnd: Date;
}): Entitlements {
  if (subscription) {
    const isLive =
      subscription.status === "active" ||
      subscription.status === "attention" ||
      (subscription.status === "non_renewing" &&
        now < subscription.currentPeriodEnd);
    return isLive
      ? {
          assistant: true,
          documentsPerMonth: null,
          isFree: false,
          maxSeats: subscription.plan.maxSeats,
        }
      : FREE_PLAN_ENTITLEMENTS;
  }
  if (now < trialEnd) {
    return {
      assistant: true,
      documentsPerMonth: null,
      isFree: false,
      maxSeats: TRIAL_MAX_SEATS,
    };
  }
  return FREE_PLAN_ENTITLEMENTS;
}

/** The first moment of the calendar month (UTC) the date falls in. */
export function startOfUtcMonth(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}
