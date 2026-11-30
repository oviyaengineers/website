import type { UnfinishedWorkReport } from "@/lib/unfinished-work-report";
import { formatDate } from "@/lib/i18n/dates";
import { formatRupeesFromPaise, formatWeight } from "@/lib/weight";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type ReportKind = "dc-work" | "scrap";

const qty = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const money = (value: number | null) => value === null ? "—" : `₹${value.toLocaleString("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;
const kg = (mg: number | null) => mg === null
  ? "—"
  : `${(mg / 1_000_000).toLocaleString("en-IN", { maximumFractionDigits: 3 })} kg`;
const date = (value: string | null) => value ? formatDate(value, "dd MMM yyyy", "en") : "—";

export function UnfinishedWorkReportDocument({
  report,
  kind,
}: {
  report: UnfinishedWorkReport;
  kind: ReportKind;
}) {
  const scrap = kind === "scrap";
  return (
    <div className="space-y-5" lang="en">
      <header>
        <h1 className="text-2xl font-semibold">
          {scrap ? "Unfinished DC Scrap Report" : "Unfinished DC Work Report"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {scrap
            ? "Pending Scanned DCs. Scrap quantity uses the current Weight/Scrap Master; scrap value uses the approved rate for the customer DC date. Figures are estimates until the work is issued and recorded."
            : "Pending Scanned DCs. Work value uses received quantity × current Rate List rate. These are estimates until the work is issued as an Oviya Engineers DC."}
        </p>
      </header>

      {scrap ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Pending scanned DCs" value={qty(report.scans.length)} />
          <Metric label="Estimated scrap" value={kg(report.totalScrapMg)} />
          <Metric label="Estimated scrap value" value={formatRupeesFromPaise(report.scrapValuePaise)} />
          <Metric label="Lines without Master" value={qty(report.linesWithoutMaster)} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Pending scanned DCs" value={qty(report.scans.length)} />
          <Metric label="Unfinished lines" value={qty(report.lineCount)} />
          <Metric label="Received quantity" value={qty(report.totalQuantity)} />
          <Metric label="Estimated DC work value" value={money(report.dcWorkValue)} />
        </div>
      )}

      {scrap && (report.linesWithoutMaster > 0 || report.unpricedScrapLines > 0) ? (
        <p className="text-sm text-muted-foreground">
          {report.linesWithoutMaster > 0
            ? `${report.linesWithoutMaster} line(s) have no active Weight/Scrap Master.`
            : ""}{" "}
          {report.unpricedScrapLines > 0
            ? `${report.unpricedScrapLines} line(s) have no approved scrap rate for the customer DC date.`
            : ""}
        </p>
      ) : null}
      {!scrap && report.unratedWorkLines > 0 ? (
        <p className="text-sm text-muted-foreground">
          {report.unratedWorkLines} line(s) have no matching component and material Rate List entry; their value is excluded.
        </p>
      ) : null}

      {report.scans.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No pending Scanned DCs.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {report.scans.map((scan) => (
            <Card key={scan.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-base">
                  <span>{scan.customerDcNumber || "Customer DC number not entered"}</span>
                  <span className="text-sm font-normal text-muted-foreground">{scan.customer}</span>
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Customer DC date: {date(scan.customerDcDate)} · Scanned: {date(scan.scannedAt)}
                </p>
              </CardHeader>
              <CardContent className="p-0">
                {scan.lines.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-sm">
                      <thead>
                        <tr className="border-y bg-muted/40 text-left text-xs">
                          <th className="px-3 py-2">Component / Material</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          {scrap ? (
                            <>
                              <th className="px-3 py-2 text-right">Scrap / piece</th>
                              <th className="px-3 py-2 text-right">Total scrap</th>
                              <th className="px-3 py-2 text-right">Scrap rate / kg</th>
                              <th className="px-3 py-2 text-right">Scrap value</th>
                            </>
                          ) : (
                            <>
                              <th className="px-3 py-2 text-right">DC rate</th>
                              <th className="px-3 py-2 text-right">DC work value</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {scan.lines.map((line) => (
                          <tr key={line.id} className="border-b last:border-b-0">
                            <td className="px-3 py-2">
                              {line.component}{line.material ? ` / ${line.material}` : ""}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">{qty(line.quantity)}</td>
                            {scrap ? (
                              <>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {line.scrapPerPieceMg === null ? "—" : formatWeight(line.scrapPerPieceMg)}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums">{kg(line.totalScrapMg)}</td>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {line.scrapRatePaisePerKg === null
                                    ? "—"
                                    : `${formatRupeesFromPaise(line.scrapRatePaisePerKg)} / kg`}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {line.scrapValuePaise === null
                                    ? "—"
                                    : formatRupeesFromPaise(line.scrapValuePaise)}
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-3 py-2 text-right tabular-nums">{money(line.workRate)}</td>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {money(line.workValue)}
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-4 pb-4 text-sm text-muted-foreground">No component lines were saved on this scan.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
