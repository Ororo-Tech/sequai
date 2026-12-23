import { ensureBillingPlansExist } from "~/test/test-utils";

export default async function globalSetup() {
  await ensureBillingPlansExist().catch((error) => {
    console.error("✨ Failed to seed billing plans:", error);
    process.exit(1);
  });
}
