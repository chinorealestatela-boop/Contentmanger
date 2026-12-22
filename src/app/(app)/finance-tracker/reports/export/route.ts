import { requireScope } from "@/lib/queries/scope";
import { getFinanceReportData, resolveReportRange } from "@/lib/queries/finance";
import { toCsv } from "@/lib/csv";
import { formatDate } from "@/lib/format";

export async function GET(request: Request) {
  const scope = await requireScope();
  const url = new URL(request.url);
  const sp = url.searchParams;
  const range = resolveReportRange(sp.get("range") ?? undefined, sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const data = await getFinanceReportData(scope, range.from, range.to);

  const rows = [
    ["Customer", "Vehicle", "Salesperson", "Lender", "Sale Date", "Deal Status", "Funding Status", "Contract Amount", "Amount Funded", "Funded Date", "Outstanding Documents"],
    ...data.rows.map((r) => [
      r.customerName,
      r.vehicleLabel,
      r.salespersonName,
      r.lenderName ?? "Lender Not Assigned",
      formatDate(r.saleDate),
      r.dealStatus,
      r.fundingStatus,
      r.contractAmount ?? "",
      r.actualFundedAmount ?? "",
      r.fundedAt ? formatDate(r.fundedAt) : "",
      r.outstandingStipulations,
    ]),
  ];

  const date = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="finance-report-${date}.csv"`,
    },
  });
}
