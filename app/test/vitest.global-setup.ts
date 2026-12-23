import { config } from "dotenv";

import { ensureBillingPlansExist } from "./test-utils";

// Load environment variables from .env file.
config();

export default function setupVitest() {
  void ensureBillingPlansExist().catch((error) => {
    console.error("✨ Failed to seed billing plans:", error);
    process.exit(1);
  });
}
