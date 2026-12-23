import { paystackRequest } from "~/features/payments/paystack.server";

/** The intervals Paystack plans can bill on that Sequai uses. */
const paystackIntervals = { annual: "annually", monthly: "monthly" } as const;

export type PaystackPlan = {
  amount: number;
  currency: string;
  interval: string;
  name: string;
  plan_code: string;
};

export async function listPaystackPlans() {
  return await paystackRequest<PaystackPlan[]>("/plan?perPage=100");
}

export async function createPaystackPlan({
  amountMinor,
  currency,
  interval,
  name,
}: {
  amountMinor: number;
  currency: string;
  interval: keyof typeof paystackIntervals;
  name: string;
}) {
  return await paystackRequest<PaystackPlan>("/plan", {
    body: {
      amount: amountMinor,
      currency,
      interval: paystackIntervals[interval],
      name,
    },
    method: "POST",
  });
}

export type PaystackSubscription = {
  createdAt?: string;
  customer: { customer_code: string; email?: string };
  email_token: string;
  next_payment_date: string | null;
  plan: { plan_code: string };
  status: string;
  subscription_code: string;
};

export async function fetchPaystackSubscription(codeOrId: string) {
  return await paystackRequest<PaystackSubscription>(
    `/subscription/${encodeURIComponent(codeOrId)}`,
  );
}

/** Stops a subscription renewing. It stays paid until the period ends. */
export async function disablePaystackSubscription({
  code,
  token,
}: {
  code: string;
  token: string;
}) {
  await paystackRequest("/subscription/disable", {
    body: { code, token },
    method: "POST",
  });
}

/** Lets a subscription that was set not to renew renew again. */
export async function enablePaystackSubscription({
  code,
  token,
}: {
  code: string;
  token: string;
}) {
  await paystackRequest("/subscription/enable", {
    body: { code, token },
    method: "POST",
  });
}

/** A link where the customer can change their card for a subscription. */
export async function createPaystackManageLink(code: string) {
  const data = await paystackRequest<{ link: string }>(
    `/subscription/${encodeURIComponent(code)}/manage/link`,
  );
  return data.link;
}
