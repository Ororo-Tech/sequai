import { describe, expect, test } from "vitest";

import { FREE_PLAN_ENTITLEMENTS } from "./billing-entitlements";
import {
  assertCanIssueDocument,
  countDocumentsIssuedThisMonth,
  DocumentLimitError,
  retrieveEntitlementsByOrganizationId,
} from "./billing-entitlements.server";
import { createPopulatedOrganization } from "~/features/organizations/organizations-factories.server";
import {
  setupUserWithOrgAndAddAsMember,
  setupUserWithTrialOrgAndAddAsMember,
} from "~/test/server-test-utils";
import { prisma } from "~/utils/database.server";

const yesterday = () => new Date(Date.now() - 24 * 60 * 60 * 1000);

async function setupFreeOrganization() {
  const { organization } = await setupUserWithTrialOrgAndAddAsMember({
    organization: createPopulatedOrganization({ trialEnd: yesterday() }),
  });
  return organization;
}

let counter = 0;
async function issueStandaloneDocument(
  organizationId: string,
  createdAt = new Date(),
) {
  counter += 1;
  await prisma.standaloneDocument.create({
    data: {
      createdAt,
      currency: "NGN",
      customerName: "Ada",
      globalStyles: {},
      issuedAt: createdAt,
      items: [],
      number: `INV-${Date.now()}-${counter}`,
      organizationId,
      sections: [],
      totalMinor: 1000,
      type: "invoice",
    },
  });
}

describe("retrieveEntitlementsByOrganizationId()", () => {
  test("given: an organization whose trial ended and has no subscription, should: be on the free plan", async () => {
    const organization = await setupFreeOrganization();

    const actual = await retrieveEntitlementsByOrganizationId(organization.id);

    expect(actual).toEqual(FREE_PLAN_ENTITLEMENTS);
  });

  test("given: an organization with a paid subscription, should: have its plan's seats and no document limit", async () => {
    const { organization, subscription } =
      await setupUserWithOrgAndAddAsMember();

    const actual = await retrieveEntitlementsByOrganizationId(organization.id);

    expect(actual).toMatchObject({
      assistant: true,
      documentsPerMonth: null,
      isFree: false,
      maxSeats: subscription.plan.maxSeats,
    });
  });
});

describe("assertCanIssueDocument()", () => {
  test("given: a free organization with 4 documents this month, should: allow a fifth", async () => {
    const organization = await setupFreeOrganization();
    for (let index = 0; index < 4; index++) {
      await issueStandaloneDocument(organization.id);
    }

    await expect(
      assertCanIssueDocument(organization.id),
    ).resolves.toBeUndefined();
  });

  test("given: a free organization with 5 documents this month, should: refuse a sixth", async () => {
    const organization = await setupFreeOrganization();
    for (let index = 0; index < 5; index++) {
      await issueStandaloneDocument(organization.id);
    }

    await expect(assertCanIssueDocument(organization.id)).rejects.toThrow(
      DocumentLimitError,
    );
  });

  test("given: documents from earlier months, should: not count them", async () => {
    const organization = await setupFreeOrganization();
    for (let index = 0; index < 5; index++) {
      await issueStandaloneDocument(
        organization.id,
        new Date("2020-01-15T10:00:00.000Z"),
      );
    }

    expect(await countDocumentsIssuedThisMonth(organization.id)).toEqual(0);
    await expect(
      assertCanIssueDocument(organization.id),
    ).resolves.toBeUndefined();
  });

  test("given: a paid organization with many documents, should: never refuse", async () => {
    const { organization } = await setupUserWithOrgAndAddAsMember();
    for (let index = 0; index < 6; index++) {
      await issueStandaloneDocument(organization.id);
    }

    await expect(
      assertCanIssueDocument(organization.id),
    ).resolves.toBeUndefined();
  });
});
