import type { DealPaymentProvider } from "../deal-payments.server";
import { cn } from "~/lib/utils";

/** Paystack's stacked-bars mark on its brand colour. */
function PaystackMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("size-5", className)}
      fill="#00C3F7"
      viewBox="0 0 20 20"
    >
      <rect height="3" rx="1.5" width="20" y="1" />
      <rect height="3" rx="1.5" width="17" y="6" />
      <rect height="3" rx="1.5" width="20" y="11" />
      <rect height="3" rx="1.5" width="12" y="16" />
    </svg>
  );
}

export function PaymentProviderLogo({
  provider,
  className,
}: {
  provider: DealPaymentProvider;
  className?: string;
}) {
  // Paystack is the only provider.
  void provider;
  return <PaystackMark className={className} />;
}
