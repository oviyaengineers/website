import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DownloadPdfButton, PrintButton } from "@/components/print/print-button";
import { PrintFooterOption } from "@/components/print/print-footer-option";
import { PrintPreviewZoom } from "@/components/print/print-preview-zoom";
import { PrintLetterhead } from "@/components/dc-print-sheet";

/**
 * The on-screen print sheet used by ERP printouts.
 *
 * The page covers the app with the document exactly as it will be printed,
 * under a toolbar that never prints: a way back, and the Print and Download
 * PDF buttons (or the page's own actions). Printing uses the page's print CSS;
 * Download PDF uses the clean PDF endpoint without browser headers or footers.
 *
 * A new printout needs only this shell around its document, and its page
 * listed in src/lib/print/allowed-print-paths.ts.
 */
export function PrintPreview({
  back,
  actions,
  notes,
  english = false,
  keepZoomVisible = false,
  mobilePdf = false,
  showBrowserFooterOption = true,
  children,
}: {
  /** Where the toolbar's Back / Close goes. */
  back: { href: string; label: string; close?: boolean };
  /** Replaces the standard Print and Download PDF buttons. */
  actions?: React.ReactNode;
  /** Anything else for the toolbar, below the buttons: choices, hints. */
  notes?: React.ReactNode;
  /** The standard buttons in English whatever the language (Billing). */
  english?: boolean;
  /** Keep the zoom controls with the toolbar while reading the document. */
  keepZoomVisible?: boolean;
  /** Open the clean PDF from Print on phones and tablets. */
  mobilePdf?: boolean;
  showBrowserFooterOption?: boolean;
  /** The document itself, in its own print stage. */
  children: React.ReactNode;
}) {
  const BackIcon = back.close ? X : ArrowLeft;
  const toolbar = (
    <div className={`space-y-3 border-b bg-[#f4f6f9]/95 backdrop-blur ${mobilePdf ? "px-1.5 py-3 sm:p-4" : "p-4"}`}>
      <div className={`flex flex-wrap items-start justify-between ${mobilePdf ? "gap-1 sm:gap-2" : "gap-2"}`}>
        <Button
          render={<Link href={back.href} />}
          variant="outline"
          className={mobilePdf ? "h-11 sm:h-9" : undefined}
        >
          <BackIcon className="h-4 w-4" /> {back.label}
        </Button>
        <div className={`flex flex-wrap items-start justify-end ${mobilePdf ? "gap-1 sm:gap-2 [&_[data-print-hint]]:hidden" : "gap-2"}`}>
          {actions ?? <PrintActions english={english} mobilePdf={mobilePdf} />}
          {showBrowserFooterOption && (
            <div className={mobilePdf ? "hidden sm:contents" : "contents"}>
              <PrintFooterOption />
            </div>
          )}
        </div>
      </div>
      {notes}
    </div>
  );

  return (
    <div className="print-preview-overlay fixed inset-0 z-50 overflow-auto bg-[#f4f6f9] text-[#172033] print:static print:overflow-visible print:bg-white">
      {!keepZoomVisible && <div className="sticky top-0 z-10 print:hidden">{toolbar}</div>}
      <PrintPreviewZoom stickyToolbar={keepZoomVisible ? toolbar : undefined}>
        {children}
      </PrintPreviewZoom>
    </div>
  );
}

/** The standard pair: 🖨 Print and Download PDF. */
export function PrintActions({
  english = false,
  printLabel,
  mobilePdf,
}: {
  english?: boolean;
  printLabel?: string;
  mobilePdf?: boolean;
}) {
  return (
    <>
      <PrintButton english={english} label={printLabel} mobilePdf={mobilePdf} />
      <DownloadPdfButton english={english} />
    </>
  );
}

/**
 * The head of a printed report: the same letterhead as the challan and the
 * invoice, in the same ruled box, then the report's title and details on the
 * left and when it was printed on the right.
 */
export function ReportLetterhead({
  title,
  details,
  aside,
}: {
  title: string;
  details?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <header className="report-print-head">
      <div className="border border-[#222] bg-white px-6 py-2 text-[#172033]">
        <PrintLetterhead />
      </div>
      <div className="flex items-start justify-between gap-4 border-x border-b border-[#222] px-3 py-2">
        <div>
          <p className="text-base font-bold text-[#10233f]">{title}</p>
          {details}
        </div>
        {aside ? <div className="text-right text-xs text-neutral-600">{aside}</div> : null}
      </div>
    </header>
  );
}
