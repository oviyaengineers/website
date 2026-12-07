"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

// Keep the item text at about 9 pt or larger in the compact layout.
const COMPACT_SCALES = [1, 0.96, 0.92, 0.88, 0.86];

/** Fit both copies to the same scale using the actual laid-out bill content. */
export function InvoicePrintFit({ number, children }: { number: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const copies = ref.current;
    if (!copies) return;

    const pages = [...copies.querySelectorAll<HTMLElement>(".invoice-print-page")];
    const fits = () =>
      pages.every((page) => {
        const { height, minHeight } = getComputedStyle(page);
        return Number.parseFloat(height) <= Number.parseFloat(minHeight) + 0.5;
      });

    const fit = () => {
      copies.dataset.invoiceDensity = "regular";
      copies.style.removeProperty("--invoice-scale");
      if (fits()) return;

      copies.dataset.invoiceDensity = "compact";
      for (const scale of COMPACT_SCALES) {
        copies.style.setProperty("--invoice-scale", String(scale));
        if (fits()) return;
      }

      // A very long bill can flow onto continuation pages at a readable size.
      copies.style.removeProperty("--invoice-scale");
    };

    fit();
    copies.dataset.invoiceFitted = "";

    let active = true;
    void document.fonts?.ready.then(() => {
      if (active) fit();
    });
    window.addEventListener("beforeprint", fit);
    return () => {
      active = false;
      window.removeEventListener("beforeprint", fit);
    };
  }, [children]);

  return (
    <div ref={ref} className="invoice-print-copies" data-print-name={number}>
      {children}
    </div>
  );
}
