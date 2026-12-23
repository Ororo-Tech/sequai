import crypto from "node:crypto";
import { createId } from "@paralleldrive/cuid2";
import { HttpResponse, http } from "msw";
import { describe, expect, onTestFinished, test } from "vitest";

import { action } from "./paystack.webhooks.checkout";
import { priceLookupKeysByTierAndInterval } from "~/features/billing/billing-constants";
import { createPopulatedSubscriptionWithPlan } from "~/features/billing/billing-factories.server";
import { createPopulatedOrganization } from "~/features/organizations/organizations-factories.server";
import {
  deleteOrganizationFromDatabaseById,
  saveOrganizationToDatabase,
} from "~/features/organizations/organizations-model.server";
import { paystackHandlers } from "~/test/mocks/handlers/paystack";
import { setupMockServerLifecycle } from "~/test/msw-test-utils";
import { setupUserWithTrialOrgAndAddAsMember } from "~/test/server-test-utils";
import {
  createTestContextProvider,
  createTestSubscriptionForUserAndOrganization,
  ensureBillingPlanExists,
} from "~/test/test-utils";
import { prisma } from "~/utils/database.server";

const url = "http://localhost:3000/api/v1/paystack/webhooks/checkout";
const pattern = "/api/v1/paystack/webhooks/checkout";

async function sendRequest(request: Request) {
  const params = {};
  const response = await action({
    context: await createTestContextProvider({ params, pattern, request }),
    params,
    request,
    unstable_pattern: pattern,
  });
  if (!response) throw new Error("The webhook action returned no response");
  return response;
}

async function sendSignedWebhook(body: unknown) {
  const payload = JSON.stringify(body);
  const signature = crypto
    .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY ?? "")
    .update(payload, "utf8")
    .digest("hex");
  const request = new Request(url, {
    body: payload,
    headers: {
      "Content-Type": "application/json",
      "x-paystack-signature": signature,
    },
    method: "POST",
  });
  return await sendRequest(request);
}

const server = setupMockServerLifecycle(...paystackHandlers);

function mockVerifiedTransaction(transaction: {
  amount: number;
  currency: string;
  status?: string;
}) {
  server.use(
    http.get(
      "https://api.paystack.co/transaction/verify/:reference",
      ({ params }) =>
        HttpResponse.json({
          data: {
            customer: { email: "customer@example.com" },
            reference: params.reference,
            status: "success",
            ...transaction,
          },
          message: "Verification successful",
          status: true,
        }),
    ),
  );
}

/** A pending Paystack payment on no sale, so only the webhook's own work shows. */
async function setupPendingPaystackPayment() {
  const organization = await saveOrganizationToDatabase(
    createPopulatedOrganization(),
  );
  onTestFinished(async () => {
    await prisma.payment.deleteMany({
      where: { organizationId: organization.id },
    });
    await deleteOrganizationFromDatabaseById(organization.id);
  });
  const reference = `ref_${createId()}`;
  const payment = await prisma.payment.create({
    data: {
      amountMinor: 2550,
      currency: "NGN",
      organizationId: organization.id,
      customerEmail: "customer@example.com",
      items: [],
      metadata: { paystack: { reference } },
      provider: "paystack",
      providerPaymentId: reference,
      status: "pending",
    },
  });
  return { payment, reference };
}

async function readPayment(paymentId: string) {
  return await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
}

describe("/api/v1/paystack/webhooks/checkout route action", () => {
  test("given: a charge.success whose verified amount matches the payment, should: mark it succeeded", async () => {
    const { payment, reference } = await setupPendingPaystackPayment();
    mockVerifiedTransaction({ amount: 2550, currency: "NGN" });

    const response = await sendSignedWebhook({
      data: { reference },
      event: "charge.success",
    });

    expect(response.status).toBe(200);
    expect((await readPayment(payment.id)).status).toBe("succeeded");
  });

  test.each([
    {
      given: "a lower verified amount",
      transaction: { amount: 100, currency: "NGN" },
    },
    {
      given: "a different verified currency",
      transaction: { amount: 2550, currency: "USD" },
    },
  ])("given: a charge.success with $given, should: leave the payment pending", async ({
    transaction,
  }) => {
    const { payment, reference } = await setupPendingPaystackPayment();
    mockVerifiedTransaction(transaction);

    const response = await sendSignedWebhook({
      data: { reference },
      event: "charge.success",
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      message: "Ignored: amount or currency mismatch",
    });
    const state = await readPayment(payment.id);
    expect(state.status).toBe("pending");
    expect(state.metadata).toEqual({
      paystack: { reference },
      paystackMismatch: transaction,
    });
  });

  test("given: an invalid signature, should: return a 400", async () => {
    const request = new Request(url, {
      body: JSON.stringify({ data: {}, event: "charge.success" }),
      headers: { "x-paystack-signature": "0".repeat(128) },
      method: "POST",
    });

    const response = await sendRequest(request);

    expect(response.status).toBe(400);
  });
});

describe("subscription events", () => {
  const monthly = priceLookupKeysByTierAndInterval.mid.monthly;

  /** A trial organization that has started paying for the plan. */
  async function setupCheckout({
    lookupKey = monthly,
    replacesSubscriptionId,
  }: {
    lookupKey?: string;
    replacesSubscriptionId?: string;
  } = {}) {
    const { organization, user } = await setupUserWithTrialOrgAndAddAsMember();
    const plan = await ensureBillingPlanExists(lookupKey);
    const customerEmail = `payer-${createId()}@example.com`;
    const checkout = await prisma.subscriptionCheckout.create({
      data: {
        customerEmail,
        organizationId: organization.id,
        planId: plan.id,
        purchasedById: user.id,
        reference: `sub_${createId()}`,
        replacesSubscriptionId,
      },
    });
    return { checkout, customerEmail, organization, plan, user };
  }

  function createdEvent({
    customerEmail,
    planCode,
    subscriptionCode = `SUB_${createId()}`,
  }: {
    customerEmail: string;
    planCode: string;
    subscriptionCode?: string;
  }) {
    return {
      data: {
        createdAt: "2026-12-01T10:00:00.000Z",
        customer: { customer_code: "CUS_abc", email: customerEmail },
        email_token: "token_123",
        next_payment_date: "2027-01-01T10:00:00.000Z",
        plan: { plan_code: planCode },
        status: "active",
        subscription_code: subscriptionCode,
      },
      event: "subscription.create",
    };
  }

  test("given: a subscription for a payment that was started, should: record it for that organization and end the trial", async () => {
    const { checkout, customerEmail, organization, plan } =
      await setupCheckout();
    const event = createdEvent({
      customerEmail: customerEmail.toUpperCase(),
      planCode: plan.paystackPlanCode,
    });

    const response = await sendSignedWebhook(event);

    expect(response.status).toBe(200);
    const subscription = await prisma.subscription.findUniqueOrThrow({
      where: { id: event.data.subscription_code },
    });
    expect(subscription).toMatchObject({
      customerCode: "CUS_abc",
      emailToken: "token_123",
      organizationId: organization.id,
      planId: plan.id,
      status: "active",
    });
    expect(subscription.currentPeriodEnd).toEqual(
      new Date("2027-01-01T10:00:00.000Z"),
    );
    const savedCheckout = await prisma.subscriptionCheckout.findUniqueOrThrow({
      where: { reference: checkout.reference },
    });
    expect(savedCheckout.completedAt).not.toBeNull();
    const savedOrganization = await prisma.organization.findUniqueOrThrow({
      where: { id: organization.id },
    });
    expect(savedOrganization.trialEnd.getTime()).toBeLessThanOrEqual(
      Date.now(),
    );
  });

  test("given: the same subscription twice, should: record it once", async () => {
    const { customerEmail, plan } = await setupCheckout();
    const event = createdEvent({
      customerEmail,
      planCode: plan.paystackPlanCode,
    });

    await sendSignedWebhook(event);
    const response = await sendSignedWebhook(event);

    expect(response.status).toBe(200);
    expect(
      await prisma.subscription.count({
        where: { id: event.data.subscription_code },
      }),
    ).toEqual(1);
  });

  test("given: a subscription with no payment that matches, should: ask Paystack to send it again and record nothing", async () => {
    const { plan } = await setupCheckout();
    const event = createdEvent({
      customerEmail: `stranger-${createId()}@example.com`,
      planCode: plan.paystackPlanCode,
    });

    const response = await sendSignedWebhook(event);

    expect(response.status).toBe(409);
    expect(
      await prisma.subscription.count({
        where: { id: event.data.subscription_code },
      }),
    ).toEqual(0);
  });

  test("given: a subscription that replaces another, should: stop the old one", async () => {
    const { organization, user } = await setupUserWithTrialOrgAndAddAsMember();
    const old = await createTestSubscriptionForUserAndOrganization({
      lookupKey: priceLookupKeysByTierAndInterval.low.monthly,
      organization,
      subscription: createPopulatedSubscriptionWithPlan({
        organizationId: organization.id,
      }),
      user,
    });
    const plan = await ensureBillingPlanExists(monthly);
    const customerEmail = `payer-${createId()}@example.com`;
    await prisma.subscriptionCheckout.create({
      data: {
        customerEmail,
        organizationId: organization.id,
        planId: plan.id,
        purchasedById: user.id,
        reference: `sub_${createId()}`,
        replacesSubscriptionId: old.id,
      },
    });

    await sendSignedWebhook(
      createdEvent({ customerEmail, planCode: plan.paystackPlanCode }),
    );

    const replaced = await prisma.subscription.findUniqueOrThrow({
      where: { id: old.id },
    });
    expect(replaced.status).toEqual("cancelled");
  });

  test.each([
    {
      event: "subscription.not_renew",
      from: "active",
      status: "non-renewing",
      to: "non_renewing",
    },
    {
      event: "subscription.disable",
      from: "active",
      status: "cancelled",
      to: "cancelled",
    },
    {
      event: "subscription.enable",
      from: "non_renewing",
      status: "active",
      to: "active",
    },
  ] as const)("given: $event, should: move the subscription from $from to $to", async ({
    event,
    from,
    status,
    to,
  }) => {
    const { organization, user } = await setupUserWithTrialOrgAndAddAsMember();
    const subscription = await createTestSubscriptionForUserAndOrganization({
      lookupKey: monthly,
      organization,
      subscription: createPopulatedSubscriptionWithPlan({
        organizationId: organization.id,
        status: from,
      }),
      user,
    });

    const response = await sendSignedWebhook({
      data: {
        customer: { customer_code: subscription.customerCode, email: "a@b.co" },
        email_token: subscription.emailToken,
        next_payment_date: "2027-02-01T00:00:00.000Z",
        plan: { plan_code: subscription.plan.paystackPlanCode },
        status,
        subscription_code: subscription.id,
      },
      event,
    });

    expect(response.status).toBe(200);
    const updated = await prisma.subscription.findUniqueOrThrow({
      where: { id: subscription.id },
    });
    expect(updated.status).toEqual(to);
    expect(updated.currentPeriodEnd).toEqual(
      new Date("2027-02-01T00:00:00.000Z"),
    );
  });

  test("given: a failed payment on a subscription, should: mark it as needing attention", async () => {
    const { organization, user } = await setupUserWithTrialOrgAndAddAsMember();
    const subscription = await createTestSubscriptionForUserAndOrganization({
      lookupKey: monthly,
      organization,
      subscription: createPopulatedSubscriptionWithPlan({
        organizationId: organization.id,
      }),
      user,
    });

    const response = await sendSignedWebhook({
      data: { subscription: { subscription_code: subscription.id } },
      event: "invoice.payment_failed",
    });

    expect(response.status).toBe(200);
    const updated = await prisma.subscription.findUniqueOrThrow({
      where: { id: subscription.id },
    });
    expect(updated.status).toEqual("attention");
  });

  test("given: a renewal payment on a subscription that needed attention, should: make it active again with its new period", async () => {
    const { organization, user } = await setupUserWithTrialOrgAndAddAsMember();
    const subscription = await createTestSubscriptionForUserAndOrganization({
      lookupKey: monthly,
      organization,
      subscription: createPopulatedSubscriptionWithPlan({
        organizationId: organization.id,
        status: "attention",
      }),
      user,
    });
    const paidAt = "2027-01-01T10:00:00.000Z";

    const response = await sendSignedWebhook({
      data: {
        customer: { customer_code: subscription.customerCode },
        paid_at: paidAt,
        plan: { plan_code: subscription.plan.paystackPlanCode },
        reference: `renewal_${createId()}`,
      },
      event: "charge.success",
    });

    expect(response.status).toBe(200);
    const updated = await prisma.subscription.findUniqueOrThrow({
      where: { id: subscription.id },
    });
    expect(updated.status).toEqual("active");
    expect(updated.currentPeriodStart).toEqual(new Date(paidAt));
    // The mock Paystack says the next payment is a month out.
    expect(updated.currentPeriodEnd.getTime()).toBeGreaterThan(Date.now());
  });
});
