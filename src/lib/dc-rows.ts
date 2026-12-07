import { createClient } from "@/lib/supabase/server";
import { readAllRows } from "@/lib/supabase/read-rows";
import { componentNameIndex, componentNameOf } from "@/lib/dc-components";
import { figuresFor, indexChain, isOriginalLine } from "@/lib/dc-chain";
import { withDraftFlags } from "@/lib/dc-chain-data";

/**
 * One item line, flattened with the challan and customer it belongs to.
 *
 * The Completed and Stock pages ask the same question of the same data and
 * differ only in which side of the balance they keep, so they share this rather
 * than each assembling it.
 */
export type DcRow = {
  id: string;
  dcId: string;
  /** Our challan. */
  dcNumber: string;
  dcDate: string;
  customerName: string;
  /** The customer's own references, which can be several on one challan. */
  customerDcNumbers: string[];
  customerDcDates: string[];
  component: string;
  componentId: string | null;
  material: string | null;
  received: number;
  sent: number;
  materialProblem: number;
  rejection: number;
  /** Everything accounted for back to the customer. */
  outward: number;
  /** Received minus outward: still on our floor when positive. */
  pending: number;
};

/** Every item line on file, newest challan first. */
export async function fetchDcRows(): Promise<DcRow[]> {
  const supabase = await createClient();

  const [dcs, rawItems, customers, picklist] = await Promise.all([
    readAllRows(
      supabase
        .from("delivery_challans")
        .select("id, dc_number, dc_date, customer_id, customer_dc_number, customer_dc_date, status")
        .order("dc_date", { ascending: false }).order("id"),
      "Challans for stock and completed work"
    ),
    readAllRows(supabase.from("delivery_challan_items").select("*").order("sort_order").order("id"), "DC items"),
    readAllRows(supabase.from("customers").select("id, name").order("id"), "Customers"),
    readAllRows(supabase.from("dc_picklist_items").select("id, name, kind").eq("kind", "component").order("id"), "Components"),
  ]);

  const dcById = new Map(dcs.map((dc) => [dc.id, dc]));
  const customerById = new Map(customers.map((c) => [c.id, c.name]));
  // Marked draft or not and run through the calculation every screen shares:
  // a confirmed later despatch is folded onto the lot it came from, a draft
  // one is not. The continuation lines themselves are not listed: they record
  // movement, not stock, and showing them would subtract the same pieces twice.
  const items = withDraftFlags(
    rawItems,
    new Map(dcs.map((dc) => [dc.id, dc.status]))
  );
  const chain = indexChain(items);
  // Names come from the master list wherever the row carries an id, so a
  // rename in Settings shows up here without rewriting a single challan.
  const componentNames = componentNameIndex(picklist);

  const rows = items.flatMap((item) => {
    const dc = dcById.get(item.dc_id);
    if (!dc) return [];
    // A draft has not been issued, so it is neither stock nor completed work.
    if (dc.status === "draft") return [];
    if (!isOriginalLine(item)) return [];
    const line = figuresFor(item, chain);
    return [
      {
        id: item.id,
        dcId: dc.id,
        dcNumber: dc.dc_number,
        dcDate: dc.dc_date,
        customerName: customerById.get(dc.customer_id) ?? "-",
        customerDcNumbers: (dc.customer_dc_number ?? []).filter(Boolean) as string[],
        customerDcDates: (dc.customer_dc_date ?? []).filter(Boolean) as string[],
        component: componentNameOf(item, componentNames),
        componentId: item.component_id,
        material: item.material,
        received: line.received,
        sent: line.sent,
        materialProblem: line.materialProblem,
        rejection: line.rejection,
        outward: line.total,
        pending: line.balance ?? 0,
      },
    ];
  });

  // The item query is ordered within a challan; this orders the challans.
  const dcOrder = new Map(dcs.map((dc, i) => [dc.id, i]));
  return rows.sort((a, b) => (dcOrder.get(a.dcId) ?? 0) - (dcOrder.get(b.dcId) ?? 0));
}
