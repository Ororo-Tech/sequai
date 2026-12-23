import { describe, expect, test, vi } from "vitest";

import {
  DealTransitionError,
  sendDealDocument,
  startDeal,
} from "./deal-engine.server";
import type { DealLineItem } from "./deal-items";
import { createPopulatedCustomer } from "~/features/customers/customers-factories.server";
import { createPopulatedOrganization } from "~/features/organizations/organizations-factories.server";
import { WORKFLOW_SAMPLES } from "~/features/workflows/workflow-samples";
import { saveWorkflowWithStepsToDatabase } from "~/features/workflows/workflows-model.server";
import { setupUserWithTrialOrgAndAddAsMember } from "~/test/server-test-utils";
import { prisma } from "~/utils/database.server";

vi.mock("~/features/templates/shared/utils/pdf-generator.server", () => ({
  generatePDF: vi.fn().mockResolvedValue(Buffer.from("mock-pdf-content")),
}));

const items: DealLineItem[] = [
  {
    description: "",
    discountBps: 0,
    name: "Hall booking",
    productId: null,
    quantity: 1,
    taxRateBps: 0,
    unit: "day",
    unitPriceMinor: 5_000_000,
  },
];

/** An organization on the free plan: no subscription and a trial that ended. */
async function setupFreeOrganization() {
  const { organization, user } = await setupUserWithTrialOrgAndAddAsMember({
    organization: createPopulatedOrganization({
      trialEnd: new Date(Date.now() - 24 * 60 * 60 * 1000),
    }),
  });
  const customer = await prisma.customer.create({
    data: createPopulatedCustomer({ organizationId: organization.id }),
  });
  const workflow = await saveWorkflowWithStepsToDatabase({
    description: "",
    name: "Simple invoice",
    organizationId: organization.id,
    sampleKey: "simpleInvoice",
    steps: WORKFLOW_SAMPLES.simpleInvoice.map(({ stepName, ...settings }) => ({
      ...settings,
      name: stepName,
      templateId: null,
    })),
  });
  const actor = { party: "business" as const, userId: user.id };
  const startInvoice = async () => {
    const { result } = await startDeal({
      actor,
      currency: "NGN",
      customerId: customer.id,
      items,
      organizationId: organization.id,
      title: "Hall for Kemi",
      workflowId: workflow.id,
    });
    const document = await prisma.dealDocument.findFirstOrThrow({
      where: { dealId: result.id },
    });
    return { dealId: result.id, documentId: document.id };
  };
  return { actor, organization, startInvoice };
}

async function useUpDocuments(organizationId: string, count: number) {
  for (let index = 0; index < count; index++) {
    await prisma.standaloneDocument.create({
      data: {
        currency: "NGN",
        customerName: "Ada",
        globalStyles: {},
        issuedAt: new Date(),
        items: [],
        number: `INV-LIMIT-${index}`,
        organizationId,
        sections: [],
        totalMinor: 1000,
        type: "invoice",
      },
    });
  }
}

describe("the free plan's document limit", () => {
  test("given: a free organization under its 5 documents, should: send the document", async () => {
    const { actor, organization, startInvoice } = await setupFreeOrganization();
    await useUpDocuments(organization.id, 4);
    const { dealId, documentId } = await startInvoice();

    await sendDealDocument({
      actor,
      dealId,
      documentId,
      organizationId: organization.id,
    });

    const sent = await prisma.dealDocument.findUniqueOrThrow({
      where: { id: documentId },
    });
    expect(sent.status).toEqual("sent");
  });

  test("given: a free organization that used its 5 documents, should: refuse to send another and leave it a draft", async () => {
    const { actor, organization, startInvoice } = await setupFreeOrganization();
    await useUpDocuments(organization.id, 5);
    const { dealId, documentId } = await startInvoice();

    const attempt = sendDealDocument({
      actor,
      dealId,
      documentId,
      organizationId: organization.id,
    });

    await expect(attempt).rejects.toThrow(DealTransitionError);
    await expect(attempt).rejects.toMatchObject({
      code: "documentLimitReached",
    });
    const draft = await prisma.dealDocument.findUniqueOrThrow({
      where: { id: documentId },
    });
    expect(draft.status).toEqual("draft");
    expect(draft.number).toBeNull();
  });
});
