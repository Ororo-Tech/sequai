import type { Entitlements } from "./billing-entitlements";
import { getEntitlements, startOfUtcMonth } from "./billing-entitlements";
import { latestSubscriptionInclude } from "./subscriptions-model.server";
import { prisma } from "~/utils/database.server";

/** The entitlements of an organization, read from the database. */
export async function retrieveEntitlementsByOrganizationId(
  organizationId: string,
  now = new Date(),
): Promise<Entitlements> {
  const organization = await prisma.organization.findUnique({
    select: { subscriptions: latestSubscriptionInclude, trialEnd: true },
    where: { id: organizationId },
  });
  if (!organization) {
    throw new Error(`Organization ${organizationId} not found`);
  }
  return getEntitlements({
    now,
    subscription: organization.subscriptions[0],
    trialEnd: organization.trialEnd,
  });
}

/** Documents the organization has issued this month: sent on a sale or made on their own. */
export async function countDocumentsIssuedThisMonth(
  organizationId: string,
  now = new Date(),
) {
  const since = startOfUtcMonth(now);
  const [dealDocuments, standaloneDocuments] = await Promise.all([
    prisma.dealDocument.count({
      where: {
        deal: { organizationId },
        issuedAt: { gte: since },
        number: { not: null },
      },
    }),
    prisma.standaloneDocument.count({
      where: { createdAt: { gte: since }, organizationId },
    }),
  ]);
  return dealDocuments + standaloneDocuments;
}

/** Thrown when the free plan's monthly document limit is used up. */
export class DocumentLimitError extends Error {
  constructor(readonly limit: number) {
    super(`The plan allows ${limit} documents a month`);
  }
}

/**
 * Throws a `DocumentLimitError` when issuing one more document would go over
 * the plan's monthly limit. Plans without a limit never throw.
 */
export async function assertCanIssueDocument(
  organizationId: string,
  now = new Date(),
) {
  const { documentsPerMonth } = await retrieveEntitlementsByOrganizationId(
    organizationId,
    now,
  );
  if (documentsPerMonth === null) return;
  const issued = await countDocumentsIssuedThisMonth(organizationId, now);
  if (issued >= documentsPerMonth) {
    throw new DocumentLimitError(documentsPerMonth);
  }
}
