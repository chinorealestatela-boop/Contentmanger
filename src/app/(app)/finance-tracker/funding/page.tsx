import Link from "next/link";
import { requireScope } from "@/lib/queries/scope";
import { getFundingTrackerDeals } from "@/lib/queries/finance";
import { fundingStatusMeta } from "@/lib/finance/constants";
import { formatCurrency, formatDate } from "@/lib/format";

export const metadata = { title: "Funding Tracker | Finance & Funding Tracker" };

export default async function FundingTrackerPage() {
  const scope = await requireScope();
  const deals = await getFundingTrackerDeals(scope);

  const totalExpected = deals.reduce((sum, d) => sum + (d.expectedFundingAmount ?? d.contractAmount ?? 0), 0);
  const totalFunded = deals.reduce((sum, d) => sum + (d.actualFundedAmount ?? 0), 0);
  const totalRemaining = deals.reduce((sum, d) => sum + (d.remainingAmount ?? 0), 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Funding Tracker</h1>
        <p className="text-[13.5px] text-[var(--text-muted)]">Every deal still waiting on funding, oldest first.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card p-3.5"><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Deals Awaiting Funding</p><p className="text-xl font-bold text-[var(--text)]">{deals.length}</p></div>
        <div className="card p-3.5"><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Expected</p><p className="text-xl font-bold text-[var(--text)]">{formatCurrency(totalExpected)}</p></div>
        <div className="card p-3.5"><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Already Funded (Partial)</p><p className="text-xl font-bold text-emerald-700">{formatCurrency(totalFunded)}</p></div>
        <div className="card p-3.5"><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Remaining</p><p className="text-xl font-bold text-amber-700">{formatCurrency(totalRemaining)}</p></div>
      </div>

      <section className="card divide-y divide-[var(--border)]">
        {deals.length === 0 && <p className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">Nothing waiting on funding.</p>}
        {deals.map((d) => {
          const funding = fundingStatusMeta(d.fundingStatus);
          return (
            <Link key={d.id} href={`/finance-tracker/${d.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[var(--text)]">{d.customerName}</p>
                <p className="text-[12px] text-[var(--text-muted)]">{d.vehicleLabel} · {d.lenderName ?? "Lender Not Assigned"}</p>
                <p className="text-[11.5px] text-[var(--text-faint)]">
                  {d.contractSignedAt ? `Contract signed ${formatDate(d.contractSignedAt)}` : "Contract not yet signed"}
                  {d.outstandingStipulations > 0 ? ` · ${d.outstandingStipulations} outstanding stipulation${d.outstandingStipulations === 1 ? "" : "s"}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: `${funding.color}1a`, color: funding.color }}>{funding.label}</span>
                <p className="mt-1 text-[12.5px] font-medium text-[var(--text)]">
                  {d.actualFundedAmount != null ? formatCurrency(d.actualFundedAmount) : "$0"} / {formatCurrency(d.expectedFundingAmount ?? d.contractAmount ?? 0)}
                </p>
                {d.daysSinceBooked != null && <p className="text-[11px] text-[var(--text-faint)]">{d.daysSinceBooked} day{d.daysSinceBooked === 1 ? "" : "s"} since booked</p>}
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
