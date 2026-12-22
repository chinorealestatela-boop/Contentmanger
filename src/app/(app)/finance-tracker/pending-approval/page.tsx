import Link from "next/link";
import { requireScope } from "@/lib/queries/scope";
import { getPendingApprovalDeals } from "@/lib/queries/finance";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Pending Approvals | Finance & Funding Tracker" };

export default async function PendingApprovalsPage() {
  const scope = await requireScope();
  const deals = await getPendingApprovalDeals(scope);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Pending Approvals</h1>
        <p className="text-[13.5px] text-[var(--text-muted)]">Deals submitted to a lender and still waiting on a decision, longest-waiting first.</p>
      </div>

      <section className="card divide-y divide-[var(--border)]">
        {deals.length === 0 && <p className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">Nothing waiting on a lender decision.</p>}
        {deals.map((d) => (
          <Link key={d.id} href={`/finance-tracker/${d.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[var(--text)]">{d.customerName}</p>
              <p className="text-[12px] text-[var(--text-muted)]">{d.vehicleLabel} · {d.lenderName ?? "Lender Not Assigned"}</p>
              <p className="text-[11.5px] text-[var(--text-faint)]">
                {d.submittedToLenderAt ? `Submitted ${formatDate(d.submittedToLenderAt)}` : "Not yet submitted to lender"}
                {d.outstandingStipulations > 0 ? ` · ${d.outstandingStipulations} outstanding stipulation${d.outstandingStipulations === 1 ? "" : "s"}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              {d.daysSinceSubmitted != null && (
                <span className={`badge ${d.daysSinceSubmitted >= 5 ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                  {d.daysSinceSubmitted} day{d.daysSinceSubmitted === 1 ? "" : "s"}
                </span>
              )}
              <p className="mt-1 text-[12px] font-medium text-[var(--text)]">{d.nextAction}</p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
