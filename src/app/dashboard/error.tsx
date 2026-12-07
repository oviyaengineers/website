"use client";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/i18n-provider";

export default function DashboardLoadError({ retry }: { retry: () => void }) {
  const { t } = useI18n();

  return (
    <section data-dashboard-load-error role="alert" className="space-y-3 rounded-lg border p-5">
      <h1 className="text-lg font-semibold">{t("common.loadFailed")}</h1>
      <Button type="button" variant="outline" onClick={retry}>{t("common.retry")}</Button>
    </section>
  );
}
