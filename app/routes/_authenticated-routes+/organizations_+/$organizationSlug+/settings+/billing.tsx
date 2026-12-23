import { data, href, useNavigation } from "react-router";

import type { Route } from "./+types/billing";
import { GeneralErrorBoundary } from "~/components/general-error-boundary";
import { billingAction } from "~/features/billing/billing-action.server";
import {
  allLookupKeys,
  CANCEL_SUBSCRIPTION_INTENT,
  MANAGE_PAYMENT_METHOD_INTENT,
  priceLookupKeysByTierAndInterval,
  RESUME_SUBSCRIPTION_INTENT,
} from "~/features/billing/billing-constants";
import {
  getCreateSubscriptionModalProps,
  mapSubscriptionDataToBillingPageProps,
} from "~/features/billing/billing-helpers.server";
import { BillingPage } from "~/features/billing/billing-page";
import { retrieveBillingPlansFromDatabaseByLookupKeys } from "~/features/billing/billing-plans-model.server";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { organizationMembershipContext } from "~/features/organizations/organizations-middleware.server";
import { OrganizationMembershipRole } from "~/generated/browser";
import { getPageTitle } from "~/utils/get-page-title.server";
import { notFound } from "~/utils/http-responses.server";

export async function loader({ context, params }: Route.LoaderArgs) {
  const { organization, headers, role } = context.get(
    organizationMembershipContext,
  );
  const plans = await retrieveBillingPlansFromDatabaseByLookupKeys(
    allLookupKeys as unknown as string[],
  );
  const i18n = getInstance(context);
  const t = i18n.t.bind(i18n);

  if (role === OrganizationMembershipRole.member) {
    throw notFound();
  }

  const trialPlan = plans.find(
    ({ lookupKey }) =>
      lookupKey === priceLookupKeysByTierAndInterval.high.monthly,
  );

  return data(
    {
      billingPageProps: {
        ...mapSubscriptionDataToBillingPageProps({
          now: new Date(),
          organization,
          trialPlan,
        }),
        ...getCreateSubscriptionModalProps(organization, plans),
      },
      breadcrumb: {
        title: t("billing:billingPage.breadcrumb"),
        to: href("/organizations/:organizationSlug/settings/billing", {
          organizationSlug: params.organizationSlug,
        }),
      },
      pageTitle: getPageTitle(t, "billing:billingPage.pageTitle"),
    },
    { headers },
  );
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: loaderData?.pageTitle },
];

export async function action(args: Route.ActionArgs) {
  return await billingAction(args);
}

export default function OrganizationBillingSettingsRoute({
  actionData,
  loaderData,
}: Route.ComponentProps) {
  const { billingPageProps } = loaderData;

  const navigation = useNavigation();
  const isCancellingSubscription =
    navigation.formData?.get("intent") === CANCEL_SUBSCRIPTION_INTENT;
  const isResumingSubscription =
    navigation.formData?.get("intent") === RESUME_SUBSCRIPTION_INTENT;
  const isManagingPaymentMethod =
    navigation.formData?.get("intent") === MANAGE_PAYMENT_METHOD_INTENT;

  return (
    <BillingPage
      {...billingPageProps}
      isCancellingSubscription={isCancellingSubscription}
      isManagingPaymentMethod={isManagingPaymentMethod}
      isResumingSubscription={isResumingSubscription}
      // @ts-expect-error - actionData is typed as never for some reason
      lastResult={actionData?.result}
    />
  );
}

export function ErrorBoundary() {
  return <GeneralErrorBoundary />;
}
