"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Use one sheet for short DCs and give longer copies room to print in full. */
export function DcPrintAutoFit({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const page = ref.current;
    if (!page) return;

    const copies = [...page.querySelectorAll<HTMLElement>(".dc-print-sheet-single")];
    const fit = () => {
      page.dataset.dcLayout = "half";
      const overflows = copies.some((copy) => {
        const table = copy.querySelector(".dc-print-items-table");
        const signatures = copy.querySelector(".dc-print-signatures");
        // The table wrapper can shrink without shrinking the actual rows.
        return copy.scrollHeight > copy.clientHeight + 1 ||
          Boolean(table && signatures &&
            table.getBoundingClientRect().bottom > signatures.getBoundingClientRect().top);
      });
      if (overflows) page.dataset.dcLayout = "full";
    };

    fit();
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

  return <div className="dc-print-page dc-print-page-single" ref={ref}>{children}</div>;
}
