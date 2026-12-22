import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getMissingDocuments } from "@/lib/queries/finance";

export const metadata = { title: "Missing Documents | Finance & Funding Tracker" };

export default async function MissingDocumentsPage() {
  const scope = await requireScope();
  const rows = await getMissingDocuments(scope);

  // Grouped by deal so one deal with three missing documents shows as one
  // card with three lines, not three disconnected rows.
  const byDeal = new Map<string, { customerId: string; customerName: string; vehicleLabel: string; docs: typeof rows }>();
  for (const r of rows) {
    const existing = byDeal.get(r.saleId);
    if (existing) existing.docs.push(r);
    else byDeal.set(r.saleId, { customerId: r.customerId, customerName: r.customerName, vehicleLabel: r.vehicleLabel, docs: [r] });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Missing Documents</h1>
        <p className="text-[13.5px] text-[var(--text-muted)]">Every outstanding stipulation across every sold deal, in one checklist.</p>
      </div>

      <section className="card divide-y divide-[var(--border)]">
        {byDeal.size === 0 && <p className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">No missing documents right now.</p>}
        {[...byDeal.entries()].map(([saleId, deal]) => (
          <Link key={saleId} href={`/finance-tracker/${saleId}`} className="block px-4 py-3 hover:bg-[var(--bg-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold text-[var(--text)]">{deal.customerName}</p>
              <span className="badge bg-red-100 text-red-800">{deal.docs.length} missing</span>
            </div>
            <p className="mb-1.5 text-[12px] text-[var(--text-muted)]">{deal.vehicleLabel}</p>
            <ul className="space-y-1">
              {deal.docs.map((d) => (
                <li key={d.stipulationId} className="flex items-center gap-1.5 text-[12px] text-[var(--text-faint)]">
                  <AlertTriangle size={11} className={d.lenderRejected ? "text-red-600" : "text-amber-600"} />
                  {d.documentName}
                  {d.lenderRejected && <span className="font-medium text-red-700">— rejected by lender</span>}
                  {d.daysOutstanding != null && <span>· {d.daysOutstanding} day{d.daysOutstanding === 1 ? "" : "s"} outstanding</span>}
                </li>
              ))}
            </ul>
          </Link>
        ))}
      </section>
    </div>
  );
}
