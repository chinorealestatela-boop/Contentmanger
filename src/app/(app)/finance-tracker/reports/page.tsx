import Link from "next/link";
import { Download } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getFinanceReportData, resolveReportRange } from "@/lib/queries/finance";
import { SingleSeriesBarChart, CategoricalBarChart } from "@/components/reports/Charts";
import { SectionCard } from "@/components/ui/SectionCard";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Finance Reports | Finance & Funding Tracker" };

const RANGE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "last-month", label: "Last Month" },
] as const;

export default async function FinanceReportsPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const scope = await requireScope();
  const range = resolveReportRange(sp.range, sp.from, sp.to);
  const data = await getFinanceReportData(scope, range.from, range.to);

  const monthLabel = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short" });
  };

  const exportParams = new URLSearchParams({ range: sp.range ?? "month", ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}) });

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text)]">Finance Reports</h1>
          <p className="text-[13.5px] text-[var(--text-muted)]">Showing deals sold: {range.label} ({range.from.toLocaleDateString()} – {range.to.toLocaleDateString()})</p>
        </div>
        <a href={`/finance-tracker/reports/export?${exportParams.toString()}`} className="btn btn-secondary btn-sm"><Download size={13} /> Export CSV</a>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {RANGE_OPTIONS.map((r) => (
          <Link
            key={r.key}
            href={`/finance-tracker/reports?range=${r.key}`}
            className={cn(
              "rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
              (sp.range ?? "month") === r.key ? "bg-[var(--brand)] text-white" : "border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            )}
          >
            {r.label}
          </Link>
        ))}
        <form action="/finance-tracker/reports" className="flex items-center gap-1.5">
          <input type="hidden" name="range" value="custom" />
          <input name="from" type="date" defaultValue={sp.from} className="input !w-auto py-1 text-[12px]" />
          <span className="text-[12px] text-[var(--text-faint)]">to</span>
          <input name="to" type="date" defaultValue={sp.to} className="input !w-auto py-1 text-[12px]" />
          <button type="submit" className="btn btn-secondary btn-sm">Custom</button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total Deals" value={String(data.totalDeals)} />
        <Stat label="Funded" value={String(data.totalFunded)} />
        <Stat label="Unfunded" value={String(data.totalUnfunded)} />
        <Stat label="Funding Rate" value={`${data.fundingPercentage}%`} />
        <Stat label="Avg. Days to Funding" value={data.avgDaysToFunding != null ? `${data.avgDaysToFunding}d` : "—"} />
        <Stat label="Outstanding Payments" value={formatCurrency(data.totalOutstandingPayments)} />
        <Stat label="Collection Rate" value={data.paymentCollectionRate != null ? `${data.paymentCollectionRate}%` : "—"} />
        <Stat label="Deals w/ Missing Docs" value={String(data.missingDocumentDeals)} />
      </div>

      <SectionCard title="Monthly Funding Trend (last 6 months)">
        <SingleSeriesBarChart data={data.monthlyFundingTrend.map((m) => ({ month: monthLabel(m.month), count: m.count }))} xKey="month" yKey="count" />
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SectionCard title="Deals by Lender">
          <CategoricalBarChart data={data.dealsByLender.map((d) => ({ name: d.name, count: d.count }))} xKey="name" yKey="count" knownOrder={data.dealsByLender.map((d) => d.name)} />
        </SectionCard>
        <SectionCard title="Deals by Salesperson">
          <CategoricalBarChart data={data.dealsBySalesperson.map((d) => ({ name: d.name, count: d.count }))} xKey="name" yKey="count" knownOrder={data.dealsBySalesperson.map((d) => d.name)} />
        </SectionCard>
      </div>

      {data.longestWaitingOnFunding.length > 0 && (
        <SectionCard title="Longest Waiting on Funding">
          <ul className="divide-y divide-[var(--border)]">
            {data.longestWaitingOnFunding.map((d, i) => (
              <li key={i} className="flex items-center justify-between py-2 text-[13px]">
                <span className="font-medium text-[var(--text)]">{d.customerName} — {d.vehicleLabel}</span>
                <span className="text-[var(--text-muted)]">{d.days} days</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-3.5">
      <p className="text-[11.5px] font-medium text-[var(--text-muted)]">{label}</p>
      <p className="text-xl font-bold text-[var(--text)]">{value}</p>
    </div>
  );
}
