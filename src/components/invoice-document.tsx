import Image from "next/image";
import { PrintLetterhead } from "@/components/dc-print-sheet";
import { InvoicePrintFit } from "@/components/invoice-print-fit";
import { amountInWords, formatRupees, type InvoiceTotals } from "@/lib/billing";
import { formatDate } from "@/lib/i18n/dates";
import type { BuyerSnapshot, CompanyBillingSnapshot } from "@/types/database";

/** The company as printed on every document, the same as the DC letterhead. */
const COMPANY = "OVIYA ENGINEERS";

/** Every ruled box on the bill: the same plain line as the delivery challan. */
const CELL = "invoice-cell";

export type InvoiceDocumentData = {
  /** GST Bill ON: TAX INVOICE. OFF: BILL, with no GSTIN, HSN/SAC or tax rows. */
  gst: boolean;
  /** The issued number, or a placeholder on a preview. */
  number: string;
  invoiceDate: string | null;
  dueDate: string | null;
  billingMonth: string;
  placeOfSupply: string | null;
  /** CGST + SGST within the company's state, IGST outside it. */
  intra: boolean;
  seller: CompanyBillingSnapshot | null;
  buyer: BuyerSnapshot | null;
  lines: {
    key: string;
    description: string;
    material: string | null;
    hsn: string | null;
    quantity: number;
    rate: number;
    amount: number;
  }[];
  charges: { key: string; description: string; hsn: string | null; amount: number }[];
  dcs: { dcNumber: string; dcDate: string | null; customerDcNumbers: string[] }[];
  totals: Omit<InvoiceTotals, "work">;
  notes: string | null;
  /** "CANCELLED" on a cancelled invoice, "PREVIEW" before issuing. */
  watermark?: "CANCELLED" | "PREVIEW" | null;
};

/**
 * The customer-facing bill in A4 copies, shared by the print page (from the
 * issued invoice's snapshots) and the preview shown before issuing (from the
 * form), so what is reviewed is exactly what prints. No internal DC balance
 * appears here.
 *
 * It opens with the same letterhead as the delivery challan, and the company
 * named on it is always OVIYA ENGINEERS: the legal name in Billing Details is
 * not printed as the seller, so a wrong entry there cannot put another
 * company's name on the bill. Billing stays in English.
 */
export function InvoiceDocument({ data }: { data: InvoiceDocumentData }) {
  const { gst, seller, buyer, totals } = data;
  const day = (value: string | null) =>
    value ? formatDate(value.slice(0, 10), "dd MMM yyyy", "en") : "-";
  const month = formatDate(`${data.billingMonth.slice(0, 7)}-01`, "MMMM yyyy", "en");

  // The total is what matters on the bill. Subtotal and other charges are
  // already the lines of the table above, so they are not repeated. A discount
  // is shown only when one was given, so the lines still add up to the total,
  // and a tax invoice keeps the tax it must show.
  const summaryRows: [string, number][] = [];
  if (totals.discount) summaryRows.push(["Discount", -totals.discount]);
  if (gst) {
    summaryRows.push(["Taxable value", totals.taxable]);
    if (data.intra) {
      summaryRows.push([`CGST @ ${totals.cgstRate}%`, totals.cgst]);
      summaryRows.push([`SGST @ ${totals.sgstRate}%`, totals.sgst]);
    } else {
      summaryRows.push([`IGST @ ${totals.igstRate}%`, totals.igst]);
    }
  }

  const widths = gst ? [5.5, 40, 9.5, 10.5, 8, 11, 15.5] : [6, 44, 12, 9, 13, 16];
  const headings = gst
    ? ["S.No", "Description", "Material", "HSN/SAC", "Qty", "Rate", "Amount"]
    : ["S.No", "Description", "Material", "Qty", "Rate", "Amount"];
  const hasBank = Boolean(
    seller?.bank_name ||
    seller?.bank_account_name ||
    seller?.bank_account_number ||
    seller?.bank_ifsc ||
    seller?.bank_branch
  );
  const bankParts = [
    seller?.bank_name ? `Bank: ${seller.bank_name}` : null,
    seller?.bank_account_name ? `A/c name: ${seller.bank_account_name}` : null,
    seller?.bank_account_number ? `A/c no.: ${seller.bank_account_number}` : null,
    seller?.bank_ifsc ? `IFSC: ${seller.bank_ifsc}` : null,
    seller?.bank_branch ? `Branch: ${seller.bank_branch}` : null,
  ].filter(Boolean);

  const detail = (label: string, value: string, strong = false) => (
    <>
      <span className="font-semibold">{label}</span>
      <span className={strong ? "font-bold" : ""}>{value}</span>
    </>
  );

  return (
    <InvoicePrintFit number={data.number}>
      {(["original", "duplicate"] as const).map((copy) => (
      <div key={copy} className={`invoice-print-page dc-print-copy-${copy}`}>
      {data.watermark ? (
        <div
          className={`invoice-cancelled-mark ${data.watermark === "PREVIEW" ? "invoice-preview-mark" : ""}`}
        >
          {data.watermark === "PREVIEW" ? "PREVIEW" : "CANCELLED"}
        </div>
      ) : null}

      <div className="invoice-print-content">
      {/* The delivery challan's own letterhead, in the same ruled box. */}
      <header className="invoice-letterhead relative border px-6 py-4">
        <div className="invoice-copy-label">{copy === "original" ? "ORIGINAL" : "DUPLICATE"}</div>
        <PrintLetterhead originalLogoColors />
        {gst && (seller?.gstin || seller?.state) ? (
          <p className="mt-1 text-center font-semibold">
            {[
              seller?.gstin ? `GSTIN: ${seller.gstin}` : null,
              seller?.state ? `State: ${seller.state}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </header>

      <h1 className="invoice-title border-x border-b py-2 text-center font-bold tracking-[0.12em]">
        {gst ? "TAX INVOICE" : "BILL"}
      </h1>

      <div className="invoice-details grid grid-cols-[1.25fr_1fr] border-x border-b">
        <div className="border-r px-4 py-3">
          <p className="invoice-buyer-label font-semibold uppercase tracking-wide">
            Bill To
          </p>
          <p className="invoice-buyer-name font-bold">{buyer?.name ?? ""}</p>
          {buyer?.address ? <p className="whitespace-pre-line">{buyer.address.trim()}</p> : null}
          {gst ? (
            <p>
              State: {buyer?.state ?? "-"} · GSTIN: {buyer?.gstin ?? "Unregistered"}
            </p>
          ) : buyer?.state ? (
            <p>State: {buyer.state}</p>
          ) : null}
        </div>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-4 gap-y-0.5 px-4 py-3">
          {detail(gst ? "Invoice No." : "Bill No.", data.number, true)}
          {detail(gst ? "Invoice Date" : "Bill Date", day(data.invoiceDate))}
          {detail("Billing Month", month)}
          {copy === "duplicate" ? detail("Due Date", day(data.dueDate)) : null}
          {gst ? detail("Place of Supply", data.placeOfSupply ?? "-") : null}
        </div>
      </div>

      <table className="invoice-items w-full table-fixed border-collapse">
          <colgroup>
            {widths.map((width, i) => (
              <col key={i} style={{ width: `${width}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {headings.map((heading, index) => (
                <th
                  key={heading}
                  scope="col"
                  className={`${CELL} font-semibold ${
                    index === 1 ? "text-left" : index >= headings.length - 3 ? "text-right" : "text-center"
                  }${
                    heading === "HSN/SAC" ? " invoice-hsn" : ""
                  }`}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line, index) => (
              <tr key={line.key}>
                <td className={`${CELL} text-center`}>{index + 1}</td>
                <td className={CELL}>{line.description}</td>
                <td className={`${CELL} text-center`}>{line.material ?? "-"}</td>
                {gst ? <td className={`${CELL} invoice-hsn text-center`}>{line.hsn ?? "-"}</td> : null}
                <td className={`${CELL} text-right tabular-nums`}>{line.quantity}</td>
                <td className={`${CELL} text-right tabular-nums`}>{formatRupees(line.rate)}</td>
                <td className={`${CELL} text-right tabular-nums`}>{formatRupees(line.amount)}</td>
              </tr>
            ))}
            {data.charges.map((charge, index) => (
              <tr key={charge.key}>
                <td className={`${CELL} text-center`}>{data.lines.length + index + 1}</td>
                <td className={CELL}>{charge.description}</td>
                <td className={`${CELL} text-center`}>-</td>
                {gst ? <td className={`${CELL} invoice-hsn text-center`}>{charge.hsn ?? "-"}</td> : null}
                <td className={`${CELL} text-right`}>-</td>
                <td className={`${CELL} text-right`}>-</td>
                <td className={`${CELL} text-right tabular-nums`}>{formatRupees(charge.amount)}</td>
              </tr>
            ))}
          </tbody>
      </table>

      {data.dcs.length > 0 ? (
        <div className="invoice-dc-references border px-4 py-2">
          <span className="font-semibold">DCs covered (Your DC No.): </span>
          {[...new Set(data.dcs.flatMap((dc) => dc.customerDcNumbers).filter(Boolean))].join(", ") ||
            "-"}
        </div>
      ) : null}

      <div className="invoice-footer grid grid-cols-[1.25fr_1fr] gap-2">
        <div className="flex flex-col gap-2">
          <div className="flex flex-col justify-center border px-4 py-3 only:flex-1">
            <p className="font-semibold">Amount in words</p>
            <p>{amountInWords(totals.grandTotal)}</p>
            <p className="mt-auto pt-4 font-semibold">(Labour Charges Only)</p>
          </div>
          {hasBank ? (
            <div className="border px-4 py-3">
              <p className="font-semibold">{"Bank details"}</p>
              {/* Each label stays on the line with its value. */}
              <p>
                {bankParts.map((part, i) => (
                  <span key={i}>
                    {i > 0 ? " · " : ""}
                    <span className="inline-block max-w-full align-top">{part}</span>
                  </span>
                ))}
              </p>
            </div>
          ) : null}
          {seller?.payment_terms || data.notes ? (
            <div className="border px-4 py-3">
              <p className="font-semibold">{"Payment / terms"}</p>
              {seller?.payment_terms ? (
                <p className="whitespace-pre-line">{seller.payment_terms}</p>
              ) : null}
              {data.notes ? <p className="whitespace-pre-line">{data.notes}</p> : null}
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <table className="w-full table-fixed border-collapse">
            <colgroup>
              <col />
              <col className="w-[47%]" />
            </colgroup>
            <tbody>
              {summaryRows.map(([label, value]) => (
                <tr key={label}>
                  <td className={CELL}>{label}</td>
                  <td className={`${CELL} text-right tabular-nums`}>
                    {formatRupees(value)}
                  </td>
                </tr>
              ))}
              <tr className="invoice-total font-bold">
                <td className={CELL}>Total (₹)</td>
                <td className={`${CELL} text-right tabular-nums`}>
                  {formatRupees(totals.grandTotal)}
                </td>
              </tr>
            </tbody>
          </table>
          <div className="invoice-signature flex flex-1 flex-col justify-between border px-4 py-3 text-center">
            <p className="font-semibold">{`For ${COMPANY}`}</p>
            {!data.watermark && (
              <Image
                src="/signature.png"
                alt="Authorised signature"
                width={2172}
                height={724}
                className="mx-auto h-[10mm] w-[30mm] object-contain"
                loading="eager"
                unoptimized
              />
            )}
            <div>
              {seller?.authorized_signatory ? <p>{seller.authorized_signatory}</p> : null}
              <p className="font-semibold">{"Authorised Signatory"}</p>
            </div>
          </div>
        </div>
      </div>
      </div>
      </div>
      ))}
    </InvoicePrintFit>
  );
}
