import type { HttpHandler } from "msw";
import { HttpResponse, http } from "msw";

import { requireHeader } from "../utils";

const { json } = HttpResponse;

/** Transactions initialized through the mock, so verify can echo them back. */
const transactions = new Map<string, { amount: number; currency: string }>();

/** The plans made through the mock, so a second sync finds them. */
const plans = new Map<
  string,
  {
    amount: number;
    currency: string;
    interval: string;
    name: string;
    plan_code: string;
  }
>();

export const paystackHandlers: Array<HttpHandler> = [
  http.post(
    "https://api.paystack.co/transaction/initialize",
    async ({ request }) => {
      requireHeader(request.headers, "Authorization");
      const body = (await request.json()) as {
        amount: number;
        currency: string;
        reference: string;
      };
      transactions.set(body.reference, {
        amount: body.amount,
        currency: body.currency,
      });

      return json({
        data: {
          access_code: `access_${body.reference}`,
          authorization_url: `https://checkout.paystack.com/${body.reference}`,
          reference: body.reference,
        },
        message: "Authorization URL created",
        status: true,
      });
    },
  ),
  http.get(
    "https://api.paystack.co/transaction/verify/:reference",
    ({ params, request }) => {
      requireHeader(request.headers, "Authorization");
      const reference = params.reference as string;
      const transaction = transactions.get(reference);
      if (!transaction) {
        return json(
          { message: "Transaction reference not found", status: false },
          { status: 400 },
        );
      }

      return json({
        data: {
          ...transaction,
          customer: { email: "customer@example.com" },
          reference,
          status: "success",
        },
        message: "Verification successful",
        status: true,
      });
    },
  ),
  http.get("https://api.paystack.co/plan", ({ request }) => {
    requireHeader(request.headers, "Authorization");
    return json({
      data: [...plans.values()],
      message: "Plans retrieved",
      status: true,
    });
  }),
  http.post("https://api.paystack.co/plan", async ({ request }) => {
    requireHeader(request.headers, "Authorization");
    const body = (await request.json()) as {
      amount: number;
      currency: string;
      interval: string;
      name: string;
    };
    const plan = { ...body, plan_code: `PLN_mock_${plans.size + 1}` };
    plans.set(plan.plan_code, plan);
    return json({ data: plan, message: "Plan created", status: true });
  }),
  http.get(
    "https://api.paystack.co/subscription/:code/manage/link",
    ({ params, request }) => {
      requireHeader(request.headers, "Authorization");
      return json({
        data: { link: `https://paystack.com/manage/${params.code}` },
        message: "Link generated",
        status: true,
      });
    },
  ),
  http.get(
    "https://api.paystack.co/subscription/:code",
    ({ params, request }) => {
      requireHeader(request.headers, "Authorization");
      return json({
        data: {
          customer: { customer_code: "CUS_mock" },
          email_token: "mock-token",
          next_payment_date: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          plan: { plan_code: "PLN_mock_1" },
          status: "active",
          subscription_code: params.code,
        },
        message: "Subscription retrieved",
        status: true,
      });
    },
  ),
  http.post("https://api.paystack.co/subscription/disable", ({ request }) => {
    requireHeader(request.headers, "Authorization");
    return json({
      message: "Subscription disabled successfully",
      status: true,
    });
  }),
  http.post("https://api.paystack.co/subscription/enable", ({ request }) => {
    requireHeader(request.headers, "Authorization");
    return json({ message: "Subscription enabled successfully", status: true });
  }),
];
