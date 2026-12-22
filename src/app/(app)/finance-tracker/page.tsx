import Link from "next/link";
import {
  Trophy,
  Banknote,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileWarning,
  PenLine,
  Landmark,
  Receipt,
  Wallet,
  TrendingUp,
} from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getFinanceHomeMetrics, getFinanceBottlenecks } from "@/lib/queries/finance";
import { formatCurrency } from "@/lib/format";
import { startOfMonth } from "date-fns";

export const metadata = { title: "Finance Overview | Finance & Funding Tracker" };

export default async function FinanceOverviewPage() {
  const scope = await requireScope();
  const [metrics, bottlenecks] = await Promise.all([getFinanceHomeMetrics(scope), getFinanceBottlenecks(scope)]);

  const monthStartStr = startOfMonth(new Date()).toISOString().slice(0, 10);
  const todayStr = new Date().toISOString().slice(0, 10);

  const topAlerts = [
    { label: "Booked but not funded", items: bottlenecks.bookedNotFunded, href: "/finance-tracker/funding" },
    { label: "Waiting on lender approval", items: bottlenecks.waitingOnLenderApproval, href: "/finance-tracker/pending-approval" },
    { label: "Approved but not booked", items: bottlenecks.approvedNotBooked, href: "/finance-tracker/deals?dealStatus=APPROVED" },
  ].filter((a) => a.items.length > 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Finance Overview</h1>
        <p className="text-[13.5px] text-[var(--text-muted)]">
          What needs funding, who owes money, what documents are missing, and which lenders need attention — right now.
        </p>
      </div>

      <section>
        <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">This Month</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <KpiTile icon={Trophy} label="Deals Sold This Month" value={metrics.dealsSoldThisMonth} href={`/finance-tracker/deals?dateFrom=${monthStartStr}&dateTo=${todayStr}`} />
          <KpiTile icon={Banknote} label="Amount Funded This Month" value={formatCurrency(metrics.fundedAmountThisMonth)} tone="emerald" href="/finance-tracker/deals?fundingStatus=FULLY_FUNDED" />
          <KpiTile icon={TrendingUp} label="Finance Gross This Month" value={metrics.financeGrossThisMonth != null ? formatCurrency(metrics.financeGrossThisMonth) : "Not tracked"} tone="sky" href="/finance-tracker/reports" />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">Right Now</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <KpiTile icon={Clock} label="Awaiting Funding" value={metrics.awaitingFunding} tone="amber" href="/finance-tracker/funding" />
          <KpiTile icon={CheckCircle2} label="Fully Funded" value={metrics.totalFunded} tone="emerald" href="/finance-tracker/deals?fundingStatus=FULLY_FUNDED" />
          <KpiTile icon={Clock} label="Pending Lender Approval" value={metrics.pendingLenderApproval} tone="amber" href="/finance-tracker/pending-approval" />
          <KpiTile icon={FileWarning} label="Missing Documents" value={metrics.missingDocuments} tone="red" href="/finance-tracker/missing-documents" />
          <KpiTile icon={PenLine} label="Awaiting Signatures" value={metrics.awaitingSignatures} tone="amber" href="/finance-tracker/deals?dealStatus=APPROVED" />
          <KpiTile icon={Wallet} label="Outstanding Down Payments" value={metrics.outstandingDownPaymentDeals} tone="sky" href="/payments" />
          <KpiTile icon={Landmark} label="Outstanding Pick Payments" value={metrics.outstandingPickPaymentDeals} tone="sky" href="/payments?type=PICK" />
          <KpiTile icon={Receipt} label="Outstanding First Payments" value={metrics.outstandingFirstPaymentDeals} tone="sky" href="/payments?type=FIRST" />
        </div>
      </section>

      <section className="card p-4">
        <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Total Outstanding Customer Balance</p>
        <p className="text-2xl font-bold text-[var(--text)]">{formatCurrency(metrics.totalOutstandingBalance)}</p>
        <p className="mt-0.5 text-[11.5px] text-[var(--text-faint)]">Every Pick Payment and First Payment still owed, across every sold customer.</p>
      </section>

      <section className="card">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div className="flex items-center gap-1.5">
            <AlertTriangle size={15} className="text-amber-600" />
            <h2 className="text-[14px] font-semibold text-[var(--text)]">Top Priorities</h2>
          </div>
          <Link href="/finance-tracker/alerts" className="text-[12px] font-medium text-[var(--brand)] hover:underline">View all alerts</Link>
        </div>
        {topAlerts.length === 0 ? (
          <p className="px-4 py-6 text-center text-[13px] text-[var(--text-muted)]">Nothing urgent right now.</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {topAlerts.map((a) => (
              <Link key={a.label} href={a.href} className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-[var(--bg-subtle)]">
                <span className="text-[13px] font-medium text-[var(--text)]">{a.label}</span>
                <span className="badge bg-amber-100 text-amber-800">{a.items.length}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function KpiTile({
  icon: Icon,
  label,
  value,
  href,
  tone = "brand",
}: {
  icon: typeof Trophy;
  label: string;
  value: number | string;
  href: string;
  tone?: "brand" | "emerald" | "amber" | "red" | "sky";
}) {
  const toneClass = {
    brand: "bg-[var(--brand-soft)] text-[var(--brand)]",
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    red: "bg-red-100 text-red-700",
    sky: "bg-sky-100 text-sky-700",
  }[tone];
  return (
    <Link href={href} className="card flex items-center gap-3 p-3.5 transition-shadow hover:shadow-md">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}><Icon size={18} /></div>
      <div className="min-w-0">
        <p className="truncate text-xl font-bold text-[var(--text)] tabular-nums">{value}</p>
        <p className="text-[11.5px] font-medium leading-tight text-[var(--text-muted)]">{label}</p>
      </div>
    </Link>
  );
}
