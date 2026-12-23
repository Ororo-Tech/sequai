import { init } from "@paralleldrive/cuid2";

import { deliverDealEffects } from "./deal-emails.server";
import { applyOnlinePaymentToDeal } from "./deal-engine.server";
import { notifyDealMembers } from "./deal-room.server";
import { createDealShareToken } from "./deal-share-link.server";
import translation from "~/features/localization/locales/en/translation";
import { formatMoney } from "~/features/organizations/dashboard/dashboard-format";
import { initializePaystackTransaction } from "~/features/payments/paystack.server";
import { prisma } from "~/utils/database.server";

const cuid = init({ length: 12 });

export const DEAL_PAYMENT_PROVIDERS = ["paystack"] as const;
export type DealPaymentProvider = (typeof DEAL_PAYMENT_PROVIDERS)[number];

/** Currencies Paystack can charge in. */
const PAYSTACK_CURRENCIES = new Set([
  "NGN",
  "GHS",
  "ZAR",
  "KES",
  "USD",
  "XOF",
  "EGP",
]);

/** The payment providers this server has keys for, whatever the currency. */
export function getConfiguredPaymentProviders() {
  return {
    paystack: Boolean(process.env.PAYSTACK_SECRET_KEY),
  } satisfies Record<DealPaymentProvider, boolean>;
}

/** The ways a customer can pay online in this currency, from the keys set up. */
export function getDealPaymentProviders(
  currency: string,
): DealPaymentProvider[] {
  const providers: DealPaymentProvider[] = [];
  if (
    process.env.PAYSTACK_SECRET_KEY &&
    PAYSTACK_CURRENCIES.has(currency.toUpperCase())
  ) {
    providers.push("paystack");
  }
  return providers;
}

export class DealPaymentError extends Error {
  constructor(
    readonly code: "notPayable" | "providerUnavailable" | "providerFailed",
  ) {
    super(code);
    this.name = "DealPaymentError";
  }
}

/**
 * Starts paying the deal's current payment step with Paystack and
 * returns where to send the customer. The amount always comes from the step.
 */
export async function startDealOnlinePayment({
  dealId,
  provider,
}: {
  dealId: string;
  provider: DealPaymentProvider;
}) {
  const deal = await prisma.deal.findUnique({
    include: {
      customer: { select: { email: true, name: true } },
      steps: { where: { status: "active" } },
    },
    where: { id: dealId },
  });
  const step = deal?.steps[0];
  const amountMinor = step?.amountDueMinor ?? 0;
  if (
    !deal ||
    deal.status !== "open" ||
    !step ||
    (step.kind !== "payment" && step.kind !== "caution") ||
    step.paidAt ||
    amountMinor <= 0
  ) {
    throw new DealPaymentError("notPayable");
  }
  if (
    !getDealPaymentProviders(deal.currency).includes(provider) ||
    !deal.paymentOptions.includes(provider)
  ) {
    throw new DealPaymentError("providerUnavailable");
  }
  // Paystack needs an email address to start a payment.
  const customerEmail = deal.customer.email ?? "";
  if (!customerEmail) {
    throw new DealPaymentError("providerUnavailable");
  }

  const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");
  const roomUrl = `${appUrl}/d/${createDealShareToken(deal)}`;
  const metadata = {
    customerEmail,
    dealId: deal.id,
    dealStepId: step.id,
    organizationId: deal.organizationId,
    source: "deal_payment",
  };
  const description = `${step.name} · ${deal.title}`;

  const reference = `deal_${cuid()}`;
  let authorizationUrl: string;
  try {
    ({ authorizationUrl } = await initializePaystackTransaction({
      amountMinor,
      callbackUrl: `${roomUrl}?payment=processing`,
      currency: deal.currency,
      email: customerEmail,
      metadata,
      reference,
    }));
  } catch (error) {
    console.error("Paystack initialization failed for deal", deal.id, error);
    throw new DealPaymentError("providerFailed");
  }
  await prisma.payment.create({
    data: {
      amountMinor,
      currency: deal.currency,
      customerEmail,
      customerName: deal.customer.name,
      dealId: deal.id,
      dealStepId: step.id,
      items: [{ description, quantity: 1, unitPriceMinor: amountMinor }],
      metadata: { paystack: { reference } },
      organizationId: deal.organizationId,
      provider: "paystack",
      providerPaymentId: reference,
      purpose: step.kind === "caution" ? "caution" : "sale",
      status: "pending",
    },
  });
  return authorizationUrl;
}

/**
 * After a provider confirms a deal payment: completes the payment step, sends
 * whatever that triggers (the receipt) and tells the business.
 */
export async function finishDealOnlinePayment(paymentId: string) {
  const { applied, effects } = await applyOnlinePaymentToDeal({ paymentId });
  const payment = await prisma.payment.findUnique({
    include: { deal: { include: { customer: { select: { name: true } } } } },
    where: { id: paymentId },
  });
  if (!payment?.deal) {
    return;
  }
  const amount = formatMoney({
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    locale: "en",
  });
  await notifyDealMembers({
    dealId: payment.deal.id,
    organizationId: payment.organizationId,
    text: applied
      ? `${payment.deal.customer.name} paid ${amount} online for ${payment.deal.title}`
      : `${payment.deal.customer.name} paid ${amount} for ${payment.deal.title}, but that step was already settled. Check whether to refund it.`,
  });
  if (applied) {
    const failed = await deliverDealEffects(effects, {
      appName: translation.appName,
    });
    if (failed > 0) {
      console.error(
        `Deal ${payment.deal.id}: ${failed} document email(s) failed`,
      );
    }
  }
}
