import type { Organization, Prisma, Subscription } from "~/generated/client";
import { prisma } from "~/utils/database.server";

/** An organization's newest subscription, whatever its status, with its plan. */
export const latestSubscriptionInclude = {
  orderBy: { created: "desc" },
  take: 1,
  include: { plan: true },
} satisfies Prisma.Organization$subscriptionsArgs;

/* CREATE / UPDATE */

/**
 * Saves a subscription, or brings the saved one up to date. The organization
 * and plan are connected by id.
 */
export async function upsertSubscriptionInDatabaseById(
  subscription: Prisma.SubscriptionUncheckedCreateInput,
) {
  const { id, ...fields } = subscription;
  return prisma.subscription.upsert({
    create: subscription,
    update: fields,
    where: { id },
  });
}

export async function updateSubscriptionInDatabaseById({
  id,
  subscription,
}: {
  id: Subscription["id"];
  subscription: Prisma.SubscriptionUncheckedUpdateInput;
}) {
  return prisma.subscription.update({ data: subscription, where: { id } });
}

/* READ */

export async function retrieveSubscriptionFromDatabaseById(
  id: Subscription["id"],
) {
  return prisma.subscription.findUnique({
    include: { plan: true },
    where: { id },
  });
}

export async function retrieveLatestSubscriptionByOrganizationId(
  organizationId: Organization["id"],
) {
  return prisma.subscription.findFirst({
    include: { plan: true },
    orderBy: { created: "desc" },
    where: { organizationId },
  });
}

/** The organization's subscriptions that can still renew or be cancelled. */
export async function retrieveLiveSubscriptionsByOrganizationId(
  organizationId: Organization["id"],
) {
  return prisma.subscription.findMany({
    where: {
      organizationId,
      status: { in: ["active", "non_renewing", "attention"] },
    },
  });
}
