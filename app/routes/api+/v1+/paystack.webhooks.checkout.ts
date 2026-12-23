// The old webhook path, from when it only received sale checkout payments.
// Kept so a Paystack dashboard still pointing here keeps working; new setups
// use /api/v1/paystack/webhooks.
export { action } from "./paystack.webhooks";
