-- Stripe is gone: subscriptions are billed through Paystack, and sales can no
-- longer be paid by Stripe. Stripe subscription rows are dropped; organizations
-- subscribe again on Paystack.

-- Take Stripe off the sales and workflows that offered it, before the enum loses the value.
UPDATE "Workflow" SET "paymentOptions" = array_remove("paymentOptions", 'stripe'::"PaymentOption");
UPDATE "Deal" SET "paymentOptions" = array_remove("paymentOptions", 'stripe'::"PaymentOption");

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('active', 'non_renewing', 'attention', 'cancelled');

-- CreateEnum
CREATE TYPE "BillingInterval" AS ENUM ('monthly', 'annual');

-- AlterEnum
BEGIN;
CREATE TYPE "PaymentOption_new" AS ENUM ('bankTransfer', 'paystack');
ALTER TABLE "Workflow" ALTER COLUMN "paymentOptions" DROP DEFAULT;
ALTER TABLE "Deal" ALTER COLUMN "paymentOptions" DROP DEFAULT;
ALTER TABLE "Workflow" ALTER COLUMN "paymentOptions" TYPE "PaymentOption_new"[] USING ("paymentOptions"::text::"PaymentOption_new"[]);
ALTER TABLE "Deal" ALTER COLUMN "paymentOptions" TYPE "PaymentOption_new"[] USING ("paymentOptions"::text::"PaymentOption_new"[]);
ALTER TYPE "PaymentOption" RENAME TO "PaymentOption_old";
ALTER TYPE "PaymentOption_new" RENAME TO "PaymentOption";
DROP TYPE "PaymentOption_old";
ALTER TABLE "Workflow" ALTER COLUMN "paymentOptions" SET DEFAULT ARRAY['bankTransfer', 'paystack']::"PaymentOption"[];
ALTER TABLE "Deal" ALTER COLUMN "paymentOptions" SET DEFAULT ARRAY['bankTransfer', 'paystack']::"PaymentOption"[];
COMMIT;

-- DropForeignKey
ALTER TABLE "StripeSubscription" DROP CONSTRAINT "StripeSubscription_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "StripeSubscription" DROP CONSTRAINT "StripeSubscription_purchasedById_fkey";

-- DropForeignKey
ALTER TABLE "StripeSubscriptionItem" DROP CONSTRAINT "StripeSubscriptionItem_priceId_fkey";

-- DropForeignKey
ALTER TABLE "StripeSubscriptionItem" DROP CONSTRAINT "StripeSubscriptionItem_stripeSubscriptionId_fkey";

-- DropForeignKey
ALTER TABLE "StripePrice" DROP CONSTRAINT "StripePrice_productId_fkey";

-- DropForeignKey
ALTER TABLE "StripeSubscriptionSchedule" DROP CONSTRAINT "StripeSubscriptionSchedule_subscriptionId_fkey";

-- DropForeignKey
ALTER TABLE "StripeSubscriptionSchedulePhase" DROP CONSTRAINT "StripeSubscriptionSchedulePhase_priceId_fkey";

-- DropForeignKey
ALTER TABLE "StripeSubscriptionSchedulePhase" DROP CONSTRAINT "StripeSubscriptionSchedulePhase_scheduleId_fkey";

-- DropIndex
DROP INDEX "Organization_stripeCustomerId_key";

-- AlterTable
ALTER TABLE "Organization" DROP COLUMN "stripeCustomerId",
ADD COLUMN     "paystackCustomerCode" TEXT;

-- AlterTable
ALTER TABLE "Workflow" ALTER COLUMN "paymentOptions" SET DEFAULT ARRAY['bankTransfer', 'paystack']::"PaymentOption"[];

-- AlterTable
ALTER TABLE "Deal" ALTER COLUMN "paymentOptions" SET DEFAULT ARRAY['bankTransfer', 'paystack']::"PaymentOption"[];

-- DropTable
DROP TABLE "StripeProduct";

-- DropTable
DROP TABLE "StripeSubscription";

-- DropTable
DROP TABLE "StripeSubscriptionItem";

-- DropTable
DROP TABLE "StripePrice";

-- DropTable
DROP TABLE "StripeSubscriptionSchedule";

-- DropTable
DROP TABLE "StripeSubscriptionSchedulePhase";

-- DropEnum
DROP TYPE "StripeSubscriptionStatus";

-- DropEnum
DROP TYPE "StripePriceInterval";

-- CreateTable
CREATE TABLE "BillingPlan" (
    "id" TEXT NOT NULL,
    "lookupKey" TEXT NOT NULL,
    "paystackPlanCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "maxSeats" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "interval" "BillingInterval" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "BillingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "emailToken" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "purchasedById" TEXT,
    "planId" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingPlan_lookupKey_key" ON "BillingPlan"("lookupKey");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPlan_paystackPlanCode_key" ON "BillingPlan"("paystackPlanCode");

-- CreateIndex
CREATE INDEX "Subscription_organizationId_idx" ON "Subscription"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_paystackCustomerCode_key" ON "Organization"("paystackCustomerCode");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_purchasedById_fkey" FOREIGN KEY ("purchasedById") REFERENCES "UserAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "BillingPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

