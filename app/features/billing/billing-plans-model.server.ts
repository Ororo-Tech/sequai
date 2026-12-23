import type { BillingPlan, Prisma } from "~/generated/client";
import { prisma } from "~/utils/database.server";

/* CREATE / UPDATE */

/** Saves a plan, or brings the saved one with the same lookup key up to date. */
export async function upsertBillingPlanInDatabaseByLookupKey(
  plan: Prisma.BillingPlanUncheckedCreateInput,
) {
  return prisma.billingPlan.upsert({
    create: plan,
    update: plan,
    where: { lookupKey: plan.lookupKey },
  });
}

/* READ */

export async function retrieveBillingPlanFromDatabaseByLookupKey(
  lookupKey: BillingPlan["lookupKey"],
) {
  return prisma.billingPlan.findUnique({ where: { lookupKey } });
}

export async function retrieveBillingPlanFromDatabaseByPaystackPlanCode(
  paystackPlanCode: BillingPlan["paystackPlanCode"],
) {
  return prisma.billingPlan.findUnique({ where: { paystackPlanCode } });
}

/** The plans on sale for the given lookup keys. */
export async function retrieveBillingPlansFromDatabaseByLookupKeys(
  lookupKeys: string[],
) {
  return prisma.billingPlan.findMany({
    where: { active: true, lookupKey: { in: lookupKeys } },
  });
}
