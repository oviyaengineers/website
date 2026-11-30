import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UnfinishedWorkReportDocument } from "@/components/unfinished-work-report-document";
import { fetchUnfinishedWorkReport } from "@/lib/unfinished-work-report";
import { touchModuleUnlock } from "@/lib/module-lock-server";
import { unlockPathFor } from "@/lib/module-lock";

export const metadata: Metadata = { title: "Unfinished DC Work | Oviya Engineers" };

export default async function UnfinishedDcWorkPage() {
  const returnTo = "/dashboard/reports/unfinished-work/dc-work";
  if (!(await touchModuleUnlock("billing"))) redirect(unlockPathFor("billing", returnTo));
  const report = await fetchUnfinishedWorkReport();
  return <UnfinishedWorkReportDocument report={report} kind="dc-work" />;
}
