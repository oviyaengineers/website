import Link from "next/link";
import { Layers } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { PrintActions, PrintPreview } from "@/components/print/print-preview";
import { DcPrintSheet, type PrintItem } from "@/components/dc-print-sheet";
import { DcPrintPageSetup } from "@/components/dc-print-page-setup";
import { componentNameIndex, componentNameOf } from "@/lib/dc-components";
import { isDraftDc } from "@/lib/dc-combined-print";
import { dcQrCode } from "@/lib/dc-public-link";
import { getTranslator } from "@/lib/i18n/server";

export default async function DcPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: dc, error } = await supabase.from("delivery_challans").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Delivery challan: ${error.message}`);
  if (!dc) notFound();

  const [
    { data: items, error: itemsError },
    { data: customer, error: customerError },
    { data: picklist },
    { lang, t },
    qr,
    { data: sameDay },
  ] = await Promise.all([
    supabase.from("delivery_challan_items").select("*").eq("dc_id", id).order("sort_order"),
    supabase.from("customers").select("*").eq("id", dc.customer_id).maybeSingle(),
    supabase.from("dc_picklist_items").select("id, name, kind").eq("kind", "component"),
    getTranslator(),
    // The QR opens a public, read-only copy of this challan. Printing
    // still works without it if the link cannot be made.
    dcQrCode(supabase, id),
    // Other issued challans for the same customer on the same date, which
    // Combined DC Print can put on one sheet with this one.
    supabase
      .from("delivery_challans")
      .select("id, status")
      .eq("customer_id", dc.customer_id)
      .eq("dc_date", dc.dc_date)
      .neq("id", id)
      .neq("status", "draft"),
  ]);
  if (itemsError || customerError) throw new Error(`Delivery challan print: ${(itemsError ?? customerError)?.message}`);
  // The printed challan is the document the customer signs, so it must carry
  // the part's current name rather than the spelling stored at entry.
  const componentNames = componentNameIndex(picklist ?? []);
  // Resolved once and used by both the printed sheet and the PDF, so the two
  // copies of the same document cannot name a part differently, or list
  // different parts.
  //
  // Only the lines with something entered on this challan are printed: a
  // quantity sent, returned with a material problem, or rejected. A challan
  // can carry a component that has not moved yet, and a row reading 0 on the
  // customer's copy says this despatch included a part it did not.
  const printItems: PrintItem[] = (items ?? [])
    .filter(
      (i) =>
        (Number(i.sent_qty) || 0) +
          (Number(i.material_problem_qty) || 0) +
          (Number(i.rejection_qty) || 0) >
        0
    )
    .map((i) => ({
      ...i,
      component: componentNameOf(i, componentNames),
    }));

  const canCombine = !isDraftDc(dc) && (sameDay ?? []).some((other) => !isDraftDc(other));

  return (
    <PrintPreview
      back={{ href: `/dashboard/dc/${dc.id}`, label: t("common.close"), close: true }}
      keepZoomVisible
      mobilePdf
      showBrowserFooterOption={false}
      actions={
        <>
          {canCombine && (
            <Button
              render={
                <Link
                  href={`/dashboard/dc/combined-print?date=${dc.dc_date}&customer=${dc.customer_id}`}
                />
              }
              variant="outline"
            >
              <Layers className="h-4 w-4" /> {t("dcCombined.openCombined")}
            </Button>
          )}
          <PrintActions mobilePdf />
        </>
      }
      notes={<DcPrintPageSetup />}
    >
      <div className="dc-print-stage">
        <DcPrintSheet
          challan={{
            id: dc.id,
            dcNumber: dc.dc_number,
            dcDate: dc.dc_date,
            customerDcNumber: dc.customer_dc_number,
            customerDcDate: dc.customer_dc_date,
            authorizedBy: dc.authorized_by,
            qrSvg: qr?.svg ?? null,
          }}
          customer={customer}
          items={printItems}
          lang={lang}
          t={t}
        />
      </div>
    </PrintPreview>
  );
}
