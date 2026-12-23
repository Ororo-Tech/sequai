import { href } from "react-router";

import { createSubscriptionCheckoutInDatabase } from "./paystack-subscription-events.server";
import { initializePaystackTransaction } from "~/features/payments/paystack.server";
import type {
  BillingPlan,
  Organization,
  Subscription,
  UserAccount,
} from "~/generated/client";

/**
 * Starts paying for a plan on Paystack and returns where to send the customer.
 * Paystack subscribes them to the plan once the first payment goes through.
 *
 * @param baseUrl - The app's public URL, for the page Paystack sends them back to.
 * @param customerEmail - The email Paystack bills; the subscription is matched
 * to the organization by it.
 * @param replacesSubscriptionId - A subscription this one replaces: it's
 * stopped once the new one starts.
 */
export async function startSubscriptionCheckout({
  baseUrl,
  customerEmail,
  organizationId,
  organizationSlug,
  plan,
  purchasedById,
  replacesSubscriptionId,
}: {
  baseUrl: string;
  customerEmail: string;
  organizationId: Organization["id"];
  organizationSlug: Organization["slug"];
  plan: BillingPlan;
  purchasedById: UserAccount["id"];
  replacesSubscriptionId?: Subscription["id"];
}) {
  const checkout = await createSubscriptionCheckoutInDatabase({
    customerEmail,
    organizationId,
    planId: plan.id,
    purchasedById,
    replacesSubscriptionId,
  });

  const { authorizationUrl } = await initializePaystackTransaction({
    amountMinor: plan.amountMinor,
    callbackUrl: `${baseUrl}${href(
      "/organizations/:organizationSlug/settings/billing/success",
      { organizationSlug },
    )}`,
    currency: plan.currency,
    email: customerEmail,
    metadata: {
      organizationId,
      planLookupKey: plan.lookupKey,
      source: "subscription",
    },
    plan: plan.paystackPlanCode,
    reference: checkout.reference,
  });

  return authorizationUrl;
}
