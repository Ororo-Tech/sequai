import { BILLING_CURRENCY, planCatalog } from "./billing-constants";
import { upsertBillingPlanInDatabaseByLookupKey } from "./billing-plans-model.server";
import {
  createPaystackPlan,
  listPaystackPlans,
} from "./paystack-billing.server";

/**
 * Makes the plans in the catalog exist on Paystack and in the database.
 *
 * A plan is found on Paystack by its name. One that's missing is made with the
 * catalog's price; one that exists keeps the price it has on Paystack, which is
 * what customers are charged. The database is then brought in line with
 * Paystack.
 *
 * @returns What happened to each plan.
 */
export async function syncBillingPlans() {
  const existing = await listPaystackPlans();
  const results: { lookupKey: string; made: boolean; planCode: string }[] = [];

  for (const entry of planCatalog) {
    let plan = existing.find(({ name }) => name === entry.name);
    const made = !plan;
    if (!plan) {
      plan = await createPaystackPlan({
        amountMinor: entry.amountMajor * 100,
        currency: BILLING_CURRENCY,
        interval: entry.interval,
        name: entry.name,
      });
    }

    await upsertBillingPlanInDatabaseByLookupKey({
      active: true,
      amountMinor: plan.amount,
      currency: plan.currency,
      interval: entry.interval,
      lookupKey: entry.lookupKey,
      maxSeats: entry.maxSeats,
      name: entry.name,
      paystackPlanCode: plan.plan_code,
    });
    results.push({
      lookupKey: entry.lookupKey,
      made,
      planCode: plan.plan_code,
    });
  }

  return results;
}
