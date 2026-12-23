import { data, redirect } from "react-router";
import { z } from "zod";

import { organizationMembershipContext } from "../organizations/organizations-middleware.server";
import { updateOrganizationInDatabaseById } from "../organizations/organizations-model.server";
import { startSubscriptionCheckout } from "./billing-checkout.server";
import {
  CANCEL_SUBSCRIPTION_INTENT,
  MANAGE_PAYMENT_METHOD_INTENT,
  OPEN_CHECKOUT_SESSION_INTENT,
  RESUME_SUBSCRIPTION_INTENT,
  SWITCH_SUBSCRIPTION_INTENT,
  UPDATE_BILLING_EMAIL_INTENT,
} from "./billing-constants";
import { extractBaseUrl } from "./billing-helpers.server";
import { retrieveBillingPlanFromDatabaseByLookupKey } from "./billing-plans-model.server";
import {
  cancelSubscriptionSchema,
  managePaymentMethodSchema,
  openCustomerCheckoutSessionSchema,
  resumeSubscriptionSchema,
  switchSubscriptionSchema,
  updateBillingEmailSchema,
} from "./billing-schemas";
import {
  createPaystackManageLink,
  disablePaystackSubscription,
  enablePaystackSubscription,
} from "./paystack-billing.server";
import {
  retrieveLatestSubscriptionByOrganizationId,
  updateSubscriptionInDatabaseById,
} from "./subscriptions-model.server";
import type { Route } from ".react-router/types/app/routes/_authenticated-routes+/organizations_+/$organizationSlug+/settings+/+types/billing";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { OrganizationMembershipRole } from "~/generated/client";
import { combineHeaders } from "~/utils/combine-headers.server";
import { getIsDataWithResponseInit } from "~/utils/get-is-data-with-response-init.server";
import { requestToUrl } from "~/utils/get-search-parameter-from-request.server";
import { badRequest, conflict, forbidden } from "~/utils/http-responses.server";
import { createToastHeaders } from "~/utils/toast.server";
import { validateFormData } from "~/utils/validate-form-data.server";

const schema = z.discriminatedUnion("intent", [
  cancelSubscriptionSchema,
  managePaymentMethodSchema,
  openCustomerCheckoutSessionSchema,
  resumeSubscriptionSchema,
  switchSubscriptionSchema,
  updateBillingEmailSchema,
]);

export async function billingAction({ context, request }: Route.ActionArgs) {
  try {
    const { organization, headers, role, user } = context.get(
      organizationMembershipContext,
    );
    const i18n = getInstance(context);

    const result = await validateFormData(request, schema);

    if (!result.success) {
      return result.response;
    }

    const body = result.data;

    if (role === OrganizationMembershipRole.member) {
      return forbidden();
    }

    const baseUrl = extractBaseUrl(requestToUrl(request));

    // The subscription the organization is on, unless it has ended.
    const currentSubscription = organization.subscriptions[0];
    const liveSubscription =
      currentSubscription && currentSubscription.status !== "cancelled"
        ? currentSubscription
        : undefined;
    // Paystack has to bill an email address.
    const customerEmail = organization.billingEmail || user.email;

    switch (body.intent) {
      case CANCEL_SUBSCRIPTION_INTENT: {
        if (!liveSubscription) {
          throw new Error("Organization has no active subscription");
        }

        // It stays paid for until the end of the current period.
        await disablePaystackSubscription({
          code: liveSubscription.id,
          token: liveSubscription.emailToken,
        });
        await updateSubscriptionInDatabaseById({
          id: liveSubscription.id,
          subscription: { status: "non_renewing" },
        });

        const toast = await createToastHeaders({
          title: i18n.t(
            "billing:billingPage.cancelSubscriptionModal.successTitle",
          ),
          type: "success",
        });

        return data(
          { result: undefined },
          { headers: combineHeaders(toast, headers) },
        );
      }

      case OPEN_CHECKOUT_SESSION_INTENT: {
        if (liveSubscription) {
          return conflict();
        }

        const plan = await retrieveBillingPlanFromDatabaseByLookupKey(
          body.lookupKey,
        );

        if (!plan?.active) {
          throw new Error("Plan not found");
        }

        if (organization._count.memberships > plan.maxSeats) {
          return conflict();
        }

        const checkoutUrl = await startSubscriptionCheckout({
          baseUrl,
          customerEmail,
          organizationId: organization.id,
          organizationSlug: organization.slug,
          plan,
          purchasedById: user.id,
        });

        return redirect(checkoutUrl);
      }

      case RESUME_SUBSCRIPTION_INTENT: {
        const subscription = await retrieveLatestSubscriptionByOrganizationId(
          organization.id,
        );

        if (!subscription || subscription.status === "cancelled") {
          throw new Error("Organization has no subscription to resume");
        }

        if (subscription.status === "non_renewing") {
          await enablePaystackSubscription({
            code: subscription.id,
            token: subscription.emailToken,
          });
          await updateSubscriptionInDatabaseById({
            id: subscription.id,
            subscription: { status: "active" },
          });
        }

        const toast = await createToastHeaders({
          title: i18n.t(
            "billing:billingPage.cancelAtPeriodEndBanner.resumeSuccessTitle",
          ),
          type: "success",
        });

        return data(
          { result: undefined },
          { headers: combineHeaders(toast, headers) },
        );
      }

      case SWITCH_SUBSCRIPTION_INTENT: {
        if (!liveSubscription) {
          throw new Error("Organization has no active subscription");
        }

        const plan = await retrieveBillingPlanFromDatabaseByLookupKey(
          body.lookupKey,
        );

        if (!plan?.active) {
          return badRequest({ message: "Plan not found" });
        }

        if (plan.id === liveSubscription.planId) {
          return conflict();
        }

        if (organization._count.memberships > plan.maxSeats) {
          return conflict();
        }

        // Paystack can't move a subscription to another plan: the new plan is
        // paid for now, and the old subscription stops once it starts.
        const checkoutUrl = await startSubscriptionCheckout({
          baseUrl,
          customerEmail,
          organizationId: organization.id,
          organizationSlug: organization.slug,
          plan,
          purchasedById: user.id,
          replacesSubscriptionId: liveSubscription.id,
        });

        return redirect(checkoutUrl);
      }

      case UPDATE_BILLING_EMAIL_INTENT: {
        if (body.billingEmail !== organization.billingEmail) {
          await updateOrganizationInDatabaseById({
            id: organization.id,
            organization: { billingEmail: body.billingEmail },
          });
        }

        const toast = await createToastHeaders({
          title: i18n.t(
            "billing:billingPage.updateBillingEmailModal.successTitle",
          ),
          type: "success",
        });

        return data(
          { result: undefined },
          { headers: combineHeaders(toast, headers) },
        );
      }

      case MANAGE_PAYMENT_METHOD_INTENT: {
        if (!currentSubscription) {
          throw new Error("Organization has no subscription");
        }

        const link = await createPaystackManageLink(currentSubscription.id);

        return redirect(link);
      }
    }
  } catch (error) {
    if (getIsDataWithResponseInit(error)) {
      return error;
    }

    throw error;
  }
}
