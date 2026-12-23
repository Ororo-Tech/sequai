
-- DropIndex
DROP INDEX "Organization_paystackCustomerCode_key";

-- AlterTable
ALTER TABLE "Organization" DROP COLUMN "paystackCustomerCode";

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "customerCode" TEXT NOT NULL,
ADD COLUMN     "customerEmail" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "SubscriptionCheckout" (
    "reference" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "organizationId" TEXT NOT NULL,
    "purchasedById" TEXT,
    "planId" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL,
    "replacesSubscriptionId" TEXT,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "SubscriptionCheckout_pkey" PRIMARY KEY ("reference")
);

-- CreateIndex
CREATE INDEX "SubscriptionCheckout_organizationId_idx" ON "SubscriptionCheckout"("organizationId");

-- CreateIndex
CREATE INDEX "Subscription_customerCode_idx" ON "Subscription"("customerCode");

-- AddForeignKey
ALTER TABLE "SubscriptionCheckout" ADD CONSTRAINT "SubscriptionCheckout_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

