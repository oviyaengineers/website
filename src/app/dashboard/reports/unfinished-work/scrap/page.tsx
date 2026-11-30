import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UnfinishedWorkReportDocument } from "@/components/unfinished-work-report-document";
import { fetchUnfinishedWorkReport } from "@/lib/unfinished-work-report";
import { touchModuleUnlock } from "@/lib/module-lock-server";
import { unlockPathFor } from "@/lib/module-lock";

export const metadata: Metadata = { title: "Unfinished DC Scrap Report | Oviya Engineers" };

export default async function UnfinishedScrapReportPage() {
  const returnTo = "/dashboard/reports/unfinished-work/scrap";
  if (!(await touchModuleUnlock("billing"))) redirect(unlockPathFor("billing", returnTo));
  if (!(await touchModuleUnlock("weight"))) redirect(unlockPathFor("weight", returnTo));
  const report = await fetchUnfinishedWorkReport();
  return <UnfinishedWorkReportDocument report={report} kind="scrap" />;
}
