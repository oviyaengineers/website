import type { createClient } from "@/lib/supabase/server";
import { readAllRows } from "@/lib/supabase/read-rows";
import { normalizeDcStatus } from "@/lib/dc-lifecycle";
import type { DeliveryChallanItemRow } from "@/types/database";

/**
 * Every challan line, marked with whether its challan is still a draft.
 *
 * The chain arithmetic needs that mark on each line, because a follow-up in
 * draft must not reduce the balance of the line it continues. Loading the
 * lines here, in one place, is what keeps every screen feeding the same set
 * into the same calculation.
 */

export type ChainRow = DeliveryChallanItemRow & { draft: boolean; dc_number?: string };

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Mark lines already in hand, given each challan's stored status. */
export function withDraftFlags<T extends { dc_id: string }>(
  items: T[],
  statusByDc: Map<string, string | null | undefined>
): (T & { draft: boolean })[] {
  return items.map((item) => ({
    ...item,
    draft: normalizeDcStatus(statusByDc.get(item.dc_id)) === "draft",
  }));
}

/**
 * Every line on file, marked, for any balance that has to see the whole chain.
 *
 * Each line also carries its challan's number, so a follow-up can name the
 * original it continues even when that challan is not on the page asking.
 */
export async function fetchChainRows(supabase: Supabase): Promise<ChainRow[]> {
  const [items, challans] = await Promise.all([
    readAllRows(supabase.from("delivery_challan_items").select("*").order("id"), "DC chain lines"),
    readAllRows(supabase.from("delivery_challans").select("id, status, dc_number").order("id"), "DC chain challans"),
  ]);
  const statusByDc = new Map(challans.map((dc) => [dc.id, dc.status]));
  const numberByDc = new Map(challans.map((dc) => [dc.id, dc.dc_number]));
  return withDraftFlags(items, statusByDc).map((row) => ({
    ...row,
    dc_number: numberByDc.get(row.dc_id),
  }));
}
