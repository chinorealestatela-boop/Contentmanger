import Link from "next/link";
import { Landmark, CheckCircle2, Clock, AlertTriangle, DollarSign, Settings } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getDeals, getFinanceOverviewMetrics, getFinanceBottlenecks, getLenders, getFinanceUsers, type DealFilters } from "@/lib/queries/finance";
import { DEAL_STATUSES, FUNDING_STATUSES } from "@/lib/finance/constants";
import { DealRow } from "@/components/finance/DealRow";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Finance & Funding Tracker | CRM" };

type SearchParams = Record<string, string | undefined>;

function filtersFromSearchParams(sp: SearchParams): DealFilters {
  return {
    q: sp.q || undefined,
    dealStatus: sp.dealStatus || undefined,
    fundingStatus: sp.fundingStatus || undefined,
    isBooked: sp.isBooked === "true" || sp.isBooked === "false" ? sp.isBooked : undefined,
    lenderId: sp.lenderId || undefined,
    financeManagerId: sp.financeManagerId || undefined,
    salespersonId: sp.salespersonId || undefined,
    dateFrom: sp.dateFrom || undefined,
    dateTo: sp.dateTo || undefined,
  };
}

const BOTTLENECK_SECTIONS: { key: keyof Awaited<ReturnType<typeof getFinanceBottlenecks>>; label: string; icon: typeof Clock }[] = [
  { key: "waitingOnLenderApproval", label: "Waiting on Lender Approval", icon: Clock },
  { key: "waitingOnContract", label: "Approved — Waiting on Contract", icon: AlertTriangle },
  { key: "approvedNotBooked", label: "Approved but Not Booked", icon: AlertTriangle },
  { key: "waitingOnFunding", label: "Waiting on Funding Submission", icon: Clock },
  { key: "bookedNotFunded", label: "Booked but Not Funded", icon: AlertTriangle },
];

export default async function FinanceTrackerPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const scope = await requireScope();
  const sp = await searchParams;
  const filters = filtersFromSearchParams(sp);

  const [deals, metrics, bottlenecks, lenders, users] = await Promise.all([
    getDeals(scope, filters),
    getFinanceOverviewMetrics(scope, filters),
    getFinanceBottlenecks(scope, filters),
    getLenders(),
    getFinanceUsers(),
  ]);

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text)]">Finance & Funding Tracker</h1>
          <p className="text-[13.5px] text-[var(--text-muted)]">
            Every deal from application through funding — lender, booking and funding status, and outstanding stipulations, in one place.
          </p>
        </div>
        <Link href="/finance-tracker/lenders" className="btn btn-secondary btn-sm"><Settings size={13} /> Lender Directory</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricTile icon={Landmark} label="Total Deals" value={metrics.totalDeals} />
        <MetricTile icon={CheckCircle2} label="Booked" value={metrics.totalBooked} tone="emerald" />
        <MetricTile icon={DollarSign} label="Fully Funded" value={metrics.totalFunded} tone="emerald" />
        <MetricTile icon={AlertTriangle} label="Unfunded" value={metrics.totalUnfunded} tone="amber" />
        <MetricTile icon={Clock} label="Pending Approval" value={metrics.pendingApproval} tone="amber" />
        <MetricTile icon={AlertTriangle} label="Awaiting Stipulations" value={metrics.awaitingStipulations} tone="amber" />
        <MetricTile icon={AlertTriangle} label="Missing Paperwork" value={metrics.missingPaperwork} tone="red" />
        <MetricTile icon={Clock} label="Partially Funded" value={metrics.partiallyFunded} tone="sky" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card p-3.5">
          <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Avg. Funding Turnaround</p>
          <p className="text-xl font-bold text-[var(--text)]">{metrics.avgFundingTurnaroundDays != null ? `${metrics.avgFundingTurnaroundDays} days` : "—"}</p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Expected vs. Actual Funding</p>
          <p className="text-[15px] font-bold text-[var(--text)]">{formatCurrency(metrics.totalExpectedFunding)} <span className="text-[var(--text-faint)]">/</span> {formatCurrency(metrics.totalActualFunding)}</p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Outstanding Funding Balance</p>
          <p className="text-xl font-bold text-[var(--text)]">{formatCurrency(metrics.outstandingFundingBalance)}</p>
        </div>
      </div>

      {BOTTLENECK_SECTIONS.some((s) => bottlenecks[s.key].length > 0) && (
        <section className="card divide-y divide-[var(--border)]">
          {BOTTLENECK_SECTIONS.map(({ key, label, icon: Icon }) => {
            const items = bottlenecks[key];
            if (items.length === 0) return null;
            return (
              <div key={key} className="p-4">
                <div className="mb-2 flex items-center gap-1.5">
                  <Icon size={14} className="text-amber-600" />
                  <h3 className="text-[13px] font-semibold text-[var(--text)]">{label}</h3>
                  <span className="badge bg-amber-100 text-amber-800">{items.length}</span>
                </div>
                <ul className="space-y-1">
                  {items.slice(0, 5).map((d) => (
                    <li key={d.id}>
                      <Link href={`/finance-tracker/${d.id}`} className="flex items-center justify-between gap-2 text-[12.5px] hover:text-[var(--brand)]">
                        <span className="truncate">{d.customerName} — {d.vehicleLabel}</span>
                        <span className="shrink-0 text-[var(--text-faint)]">{d.daysInStage} day{d.daysInStage === 1 ? "" : "s"}</span>
                      </Link>
                    </li>
                  ))}
                  {items.length > 5 && <li className="text-[11.5px] text-[var(--text-faint)]">+{items.length - 5} more</li>}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      <section className="card">
        <form action="/finance-tracker" className="grid grid-cols-1 gap-2.5 border-b border-[var(--border)] p-4 sm:grid-cols-3 lg:grid-cols-4">
          <input name="q" defaultValue={sp.q} placeholder="Customer, VIN, stock #, deal #…" className="input" />
          <select name="dealStatus" defaultValue={sp.dealStatus ?? ""} className="input">
            <option value="">Any deal status</option>
            {DEAL_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select name="fundingStatus" defaultValue={sp.fundingStatus ?? ""} className="input">
            <option value="">Any funding status</option>
            {FUNDING_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select name="isBooked" defaultValue={sp.isBooked ?? ""} className="input">
            <option value="">Booked or not</option>
            <option value="true">Booked</option>
            <option value="false">Not Booked</option>
          </select>
          <select name="lenderId" defaultValue={sp.lenderId ?? ""} className="input">
            <option value="">Any lender</option>
            {lenders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {scope.viewAll && (
            <select name="salespersonId" defaultValue={sp.salespersonId ?? ""} className="input">
              <option value="">Any salesperson</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
            </select>
          )}
          <select name="financeManagerId" defaultValue={sp.financeManagerId ?? ""} className="input">
            <option value="">Any finance manager</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
          </select>
          <input name="dateFrom" type="date" defaultValue={sp.dateFrom} className="input" title="Sale date from" />
          <div className="flex gap-2">
            <input name="dateTo" type="date" defaultValue={sp.dateTo} className="input" title="Sale date to" />
            <button type="submit" className="btn btn-primary shrink-0">Filter</button>
          </div>
        </form>
        {hasFilters && (
          <div className="border-b border-[var(--border)] px-4 py-2">
            <Link href="/finance-tracker" className={cn("text-[12px] font-medium text-[var(--brand)] hover:underline")}>Clear filters</Link>
          </div>
        )}
        <div className="divide-y divide-[var(--border)]">
          {deals.length === 0 && <p className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">No deals match.</p>}
          {deals.map((d) => <DealRow key={d.id} item={d} />)}
        </div>
      </section>
    </div>
  );
}

function MetricTile({ icon: Icon, label, value, tone = "brand" }: { icon: typeof Landmark; label: string; value: number; tone?: "brand" | "emerald" | "amber" | "red" | "sky" }) {
  const toneClass = {
    brand: "bg-[var(--brand-soft)] text-[var(--brand)]",
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    red: "bg-red-100 text-red-700",
    sky: "bg-sky-100 text-sky-700",
  }[tone];
  return (
    <div className="card flex items-center gap-3 p-3.5">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}><Icon size={18} /></div>
      <div><p className="text-xl font-bold text-[var(--text)] tabular-nums">{value}</p><p className="text-[11.5px] font-medium text-[var(--text-muted)]">{label}</p></div>
    </div>
  );
}
