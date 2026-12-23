import { config } from "dotenv";

import { syncBillingPlans } from "../app/features/billing/sync-billing-plans.server";

// Load environment variables from .env file
config();

const results = await syncBillingPlans();
for (const { lookupKey, made, planCode } of results) {
  console.log(`${made ? "created" : "found  "}  ${planCode}  ${lookupKey}`);
}
process.exit(0);
