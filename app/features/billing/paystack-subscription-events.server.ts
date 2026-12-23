import { createId } from "@paralleldrive/cuid2";

import { retrieveBillingPlanFromDatabaseByPaystackPlanCode } from "./billing-plans-model.server";
import {
  disablePaystackSubscription,
  fetchPaystackSubscription,
} from "./paystack-billing.server";
import {
  retrieveSubscriptionFromDatabaseById,
  updateSubscriptionInDatabaseById,
  upsertSubscriptionInDatabaseById,
} from "./subscriptions-model.server";
import type { Organization, SubscriptionStatus } from "~/generated/client";
import { prisma } from "~/utils/database.server";
import { getErrorMessage } from "~/utils/get-error-message";

/** The parts of a Paystack subscription event that matter here. */
export type PaystackSubscriptionEventData = {
  createdAt?: string;
  created_at?: string;
  customer: { customer_code: string; email: string };
  email_token: string;
  next_payment_date?: string | null;
  plan: { plan_code: string };
  status: string;
  subscription_code: string;
};

/** The parts of a Paystack `charge.success` event that matter here. */
export type PaystackChargeEventData = {
  customer?: { customer_code?: string; email?: string } | null;
  paid_at?: string | null;
  plan?: { plan_code?: string } | null;
  reference?: string;
};

/** Paystack's status for a subscription, as ours. Null when it's one we don't know. */
export function mapPaystackSubscriptionStatus(
  status: string,
): SubscriptionStatus | null {
  switch (status) {
    case "active":
      return "active";
    case "non-renewing":
      return "non_renewing";
    case "attention":
      return "attention";
    case "complete":
    case "completed":
    case "cancelled":
      return "cancelled";
    default:
      return null;
  }
}

/** A date from Paystack, or null when it's missing or unreadable. */
function toDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Starts tracking a payment for a plan. Paystack's subscription events don't
 * say which organization they're for, so the payment is remembered until the
 * subscription it starts shows up.
 */
export async function createSubscriptionCheckoutInDatabase({
  customerEmail,
  organizationId,
  planId,
  purchasedById,
  replacesSubscriptionId,
}: {
  customerEmail: string;
  organizationId: Organization["id"];
  planId: string;
  purchasedById: string;
  replacesSubscriptionId?: string;
}) {
  return prisma.subscriptionCheckout.create({
    data: {
      customerEmail,
      organizationId,
      planId,
      purchasedById,
      reference: `sub_${createId()}`,
      replacesSubscriptionId,
    },
  });
}

/**
 * Stops every subscription an organization still has from renewing. Used when
 * the organization is deleted. A subscription Paystack refuses to stop is
 * logged and skipped, so one bad subscription can't block the deletion.
 */
export async function disableOrganizationSubscriptions(
  organizationId: Organization["id"],
) {
  const subscriptions = await prisma.subscription.findMany({
    where: {
      organizationId,
      status: { in: ["active", "attention"] },
    },
  });

  for (const subscription of subscriptions) {
    try {
      await disablePaystackSubscription({
        code: subscription.id,
        token: subscription.emailToken,
      });
    } catch (error) {
      console.error(
        `Could not disable subscription ${subscription.id}`,
        getErrorMessage(error),
      );
    }
  }
}

/**
 * A subscription started: record it against the organization that paid, and
 * end that organization's free trial.
 *
 * @returns `false` when no payment matches, so nothing was recorded.
 */
export async function handleSubscriptionCreated(
  data: PaystackSubscriptionEventData,
) {
  const plan = await retrieveBillingPlanFromDatabaseByPaystackPlanCode(
    data.plan.plan_code,
  );
  if (!plan) {
    console.error(
      `Subscription ${data.subscription_code} is for an unknown plan: ${data.plan.plan_code}`,
    );
    return false;
  }

  const existing = await retrieveSubscriptionFromDatabaseById(
    data.subscription_code,
  );
  if (existing) {
    return true;
  }

  const checkout = await prisma.subscriptionCheckout.findFirst({
    orderBy: { createdAt: "desc" },
    where: {
      completedAt: null,
      customerEmail: { equals: data.customer.email, mode: "insensitive" },
      planId: plan.id,
    },
  });
  if (!checkout) {
    console.error(
      `Subscription ${data.subscription_code} has no matching payment for ${data.customer.email}`,
    );
    return false;
  }

  const now = new Date();
  await upsertSubscriptionInDatabaseById({
    created: toDate(data.createdAt ?? data.created_at) ?? now,
    currentPeriodEnd: toDate(data.next_payment_date) ?? now,
    currentPeriodStart: now,
    customerCode: data.customer.customer_code,
    customerEmail: data.customer.email,
    emailToken: data.email_token,
    id: data.subscription_code,
    organizationId: checkout.organizationId,
    planId: plan.id,
    purchasedById: checkout.purchasedById,
    status: mapPaystackSubscriptionStatus(data.status) ?? "active",
  });
  await prisma.subscriptionCheckout.update({
    data: { completedAt: now },
    where: { reference: checkout.reference },
  });
  // The trial is over once they've paid.
  await prisma.organization.updateMany({
    data: { trialEnd: now },
    where: { id: checkout.organizationId, trialEnd: { gt: now } },
  });

  // Switching plans: the old subscription stops renewing.
  if (checkout.replacesSubscriptionId) {
    const replaced = await retrieveSubscriptionFromDatabaseById(
      checkout.replacesSubscriptionId,
    );
    if (replaced && replaced.status !== "cancelled") {
      try {
        await disablePaystackSubscription({
          code: replaced.id,
          token: replaced.emailToken,
        });
        await updateSubscriptionInDatabaseById({
          id: replaced.id,
          subscription: { status: "cancelled" },
        });
      } catch (error) {
        console.error(
          `Could not stop the replaced subscription ${replaced.id}`,
          getErrorMessage(error),
        );
      }
    }
  }

  return true;
}

/** A subscription's status or next payment date changed on Paystack. */
export async function handleSubscriptionChanged(
  data: PaystackSubscriptionEventData,
) {
  const subscription = await retrieveSubscriptionFromDatabaseById(
    data.subscription_code,
  );
  if (!subscription) {
    return;
  }

  const status = mapPaystackSubscriptionStatus(data.status);
  const nextPayment = toDate(data.next_payment_date);
  await updateSubscriptionInDatabaseById({
    id: subscription.id,
    subscription: {
      ...(status && { status }),
      // A subscription that won't renew is paid up to its last payment date.
      ...(nextPayment && { currentPeriodEnd: nextPayment }),
    },
  });
}

/** A renewal payment for a subscription went through. */
export async function handleSubscriptionCharged(data: PaystackChargeEventData) {
  const customerCode = data.customer?.customer_code;
  const planCode = data.plan?.plan_code;
  if (!customerCode || !planCode) {
    return;
  }

  const subscription = await prisma.subscription.findFirst({
    orderBy: { created: "desc" },
    where: {
      customerCode,
      plan: { paystackPlanCode: planCode },
      status: { not: "cancelled" },
    },
  });
  // The first payment arrives before the subscription exists. The
  // `subscription.create` event records that one.
  if (!subscription) {
    return;
  }

  const paidAt = toDate(data.paid_at) ?? new Date();
  let currentPeriodEnd = subscription.currentPeriodEnd;
  try {
    const latest = await fetchPaystackSubscription(subscription.id);
    currentPeriodEnd = toDate(latest.next_payment_date) ?? currentPeriodEnd;
  } catch (error) {
    console.error(
      `Could not read subscription ${subscription.id} after a payment`,
      getErrorMessage(error),
    );
  }

  await updateSubscriptionInDatabaseById({
    id: subscription.id,
    subscription: {
      currentPeriodEnd,
      currentPeriodStart: paidAt,
      status: "active",
    },
  });
}

/** A renewal payment failed; Paystack will try the card again. */
export async function handleSubscriptionPaymentFailed(
  subscriptionCode: string,
) {
  const subscription =
    await retrieveSubscriptionFromDatabaseById(subscriptionCode);
  if (!subscription || subscription.status === "cancelled") {
    return;
  }
  await updateSubscriptionInDatabaseById({
    id: subscription.id,
    subscription: { status: "attention" },
  });
}
