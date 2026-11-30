import { listPendingScans } from "@/lib/actions/dc-scan-queue";
import { effectiveScrapRate, type ScrapRatePeriod } from "@/lib/weight-data";
import { createClient } from "@/lib/supabase/server";
import { gramsToMilligrams, scrapFigures, scrapValueFromWeight } from "@/lib/weight";

export type UnfinishedWorkLine = {
  id: string;
  component: string;
  material: string | null;
  quantity: number;
  workRate: number | null;
  workValue: number | null;
  scrapPerPieceMg: number | null;
  totalScrapMg: number | null;
  scrapRatePaisePerKg: number | null;
  scrapValuePaise: number | null;
};

export type UnfinishedWorkScan = {
  id: string;
  customer: string;
  customerDcNumber: string | null;
  customerDcDate: string | null;
  scannedAt: string;
  lines: UnfinishedWorkLine[];
};

export type UnfinishedWorkReport = {
  scans: UnfinishedWorkScan[];
  lineCount: number;
  totalQuantity: number;
  dcWorkValue: number;
  unratedWorkLines: number;
  totalScrapMg: number;
  scrapValuePaise: number;
  linesWithoutMaster: number;
  unpricedScrapLines: number;
};

const pairKey = (componentId: string, material: string | null) =>
  `${componentId}|${material?.trim().toLowerCase() ?? ""}`;

function materialFromDescription(description: string): string | null {
  const match = /\b(cf8m|wcb|a105)\b/i.exec(description);
  if (!match) return null;
  return match[1].toLowerCase() === "cf8m" ? "Cf8m" : match[1].toUpperCase();
}

/** Pending scanned customer DCs with current Rate List and Weight Master estimates. */
export async function fetchUnfinishedWorkReport(): Promise<UnfinishedWorkReport> {
  const supabase = await createClient();
  const [scans, customersResult, picklistResult, ratesResult, mastersResult, periodsResult] =
    await Promise.all([
      listPendingScans(),
      supabase.from("customers").select("id, name"),
      supabase.from("dc_picklist_items").select("id, name, kind").eq("kind", "component"),
      supabase.from("component_rates").select("component_id, material, rate"),
      supabase
        .from("weight_master")
        .select("component_id, material, rough_weight_g, finished_weight_g, is_active")
        .eq("is_active", true),
      supabase
        .from("scrap_rate_periods")
        .select("material_group, effective_from, effective_to, rate_per_kg")
        .order("approved_at", { ascending: false })
        .order("id", { ascending: false }),
    ]);

  const error =
    customersResult.error ?? picklistResult.error ?? ratesResult.error ?? mastersResult.error ?? periodsResult.error;
  if (error) throw new Error(`Unfinished Work report: ${error.message}`);

  const customers = new Map((customersResult.data ?? []).map((row) => [row.id, row.name]));
  const componentIds = new Map(
    (picklistResult.data ?? []).map((row) => [row.name.trim().toLowerCase(), row.id])
  );
  const workRates = new Map(
    (ratesResult.data ?? []).map((row) => [pairKey(row.component_id, row.material), Number(row.rate)])
  );
  const materialsByComponent = new Map<string, Map<string, string>>();
  for (const row of [...(ratesResult.data ?? []), ...(mastersResult.data ?? [])]) {
    const materials = materialsByComponent.get(row.component_id) ?? new Map<string, string>();
    const trimmed = row.material.trim();
    if (!materials.has(trimmed.toLowerCase())) materials.set(trimmed.toLowerCase(), trimmed);
    materialsByComponent.set(row.component_id, materials);
  }
  const masters = new Map(
    (mastersResult.data ?? []).map((row) => [pairKey(row.component_id, row.material), row])
  );
  const periods = (periodsResult.data ?? []) as ScrapRatePeriod[];

  const reportScans: UnfinishedWorkScan[] = scans.map((scan) => {
    const lines = scan.items.map((item, index): UnfinishedWorkLine => {
      const componentId = componentIds.get(item.component.trim().toLowerCase());
      const materialCandidates = componentId ? materialsByComponent.get(componentId) : undefined;
      const material = item.material?.trim() ||
        materialFromDescription(item.component) ||
        (materialCandidates?.size === 1 ? [...materialCandidates.values()][0] : null);
      const workRateValue = componentId
        ? workRates.get(pairKey(componentId, material))
        : undefined;
      const workRate = workRateValue !== undefined && Number.isFinite(workRateValue)
        ? workRateValue
        : null;
      const workValue = workRate === null
        ? null
        : Math.round((Number(item.received_qty) * workRate + Number.EPSILON) * 100) / 100;

      const master = componentId ? masters.get(pairKey(componentId, material)) : undefined;
      const dcDate = scan.customerDcDate;
      const scrapRatePaisePerKg = effectiveScrapRate(periods, material, dcDate ?? "");
      const scrapPerPieceMg = master
        ? scrapFigures(
            gramsToMilligrams(master.rough_weight_g),
            gramsToMilligrams(master.finished_weight_g),
            1,
            null
          ).scrapPerPieceMg
        : null;
      const totalScrapMg = master
        ? scrapFigures(
            gramsToMilligrams(master.rough_weight_g),
            gramsToMilligrams(master.finished_weight_g),
            Number(item.received_qty),
            null
          ).totalScrapMg
        : null;

      return {
        id: `${scan.id}:${index}`,
        component: item.component,
        material,
        quantity: Number(item.received_qty) || 0,
        workRate,
        workValue,
        scrapPerPieceMg,
        totalScrapMg,
        scrapRatePaisePerKg,
        scrapValuePaise:
          totalScrapMg === null || scrapRatePaisePerKg === null
            ? null
            : scrapValueFromWeight(totalScrapMg, scrapRatePaisePerKg),
      };
    });

    return {
      id: scan.id,
      customer: customers.get(scan.customerId ?? "") ?? "-",
      customerDcNumber: scan.customerDcNumber,
      customerDcDate: scan.customerDcDate,
      scannedAt: scan.scannedAt,
      lines,
    };
  });

  const lines = reportScans.flatMap((scan) => scan.lines);
  return {
    scans: reportScans,
    lineCount: lines.length,
    totalQuantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    dcWorkValue: lines.reduce((sum, line) => sum + (line.workValue ?? 0), 0),
    unratedWorkLines: lines.filter((line) => line.quantity > 0 && line.workValue === null).length,
    totalScrapMg: lines.reduce((sum, line) => sum + (line.totalScrapMg ?? 0), 0),
    scrapValuePaise: lines.reduce((sum, line) => sum + (line.scrapValuePaise ?? 0), 0),
    linesWithoutMaster: lines.filter((line) => line.scrapPerPieceMg === null).length,
    unpricedScrapLines: lines.filter(
      (line) => line.totalScrapMg !== null && line.scrapRatePaisePerKg === null
    ).length,
  };
}
