import { SparklesIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { href, Link } from "react-router";

import { Button } from "~/components/ui/button";

/** Shown instead of the assistant on a plan that doesn't include it. */
export function AssistantUpgradeNotice({
  organizationSlug,
}: {
  organizationSlug: string;
}) {
  const { t } = useTranslation("assistant", { keyPrefix: "upgrade" });
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <span
        aria-hidden="true"
        className="from-brand-deep to-brand-accent flex size-10 items-center justify-center rounded-full bg-gradient-to-br text-white"
      >
        <SparklesIcon className="size-5" />
      </span>
      <h2 className="text-xl font-semibold">{t("title")}</h2>
      <p className="text-muted-foreground text-sm">{t("description")}</p>
      <Button asChild>
        <Link
          to={href("/organizations/:organizationSlug/settings/billing", {
            organizationSlug,
          })}
        >
          {t("button")}
        </Link>
      </Button>
    </div>
  );
}
