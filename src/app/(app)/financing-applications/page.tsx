import Link from "next/link";
import { Landmark, CheckCircle2, HelpCircle, Users } from "lucide-react";
import { requireScope, blockFinanceManagerFromSales } from "@/lib/queries/scope";
import { getFinancingApplications } from "@/lib/queries/financingApplications";
import { FinancingApplicationRow } from "@/components/financing/FinancingApplicationRow";
import { cn } from "@/lib/utils";

export const metadata = { title: "Financing Applications | CRM" };

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "MATCHED", label: "Matched" },
  { value: "NEEDS_REVIEW", label: "Needs Review" },
  { value: "UNMATCHED", label: "Unmatched" },
  { value: "PHONE_CAPTURED", label: "Phone Captured" },
] as const;

export default async function FinancingApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  blockFinanceManagerFromSales(await requireScope());
  const sp = await searchParams;
  const status = STATUS_OPTIONS.find((s) => s.value === sp.status)?.value ?? "";
  const { items, counts } = await getFinancingApplications({ status: status || undefined, q: sp.q });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Financing Applications</h1>
        <p className="text-[13.5px] text-[var(--text-muted)]">
          Every customer who clicked Apply for Financing and submitted a phone number before leaving for H&amp;H&rsquo;s own application page.
          Matching only ever links a submission to an existing customer here — it never changes who a customer is assigned to.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card flex items-center gap-3 p-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]"><Landmark size={18} /></div>
          <div><p className="text-xl font-bold text-[var(--text)] tabular-nums">{counts.total}</p><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Total Submitted</p></div>
        </div>
        <div className="card flex items-center gap-3 p-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><CheckCircle2 size={18} /></div>
          <div><p className="text-xl font-bold text-[var(--text)] tabular-nums">{counts.matched}</p><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Matched</p></div>
        </div>
        <div className="card flex items-center gap-3 p-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><HelpCircle size={18} /></div>
          <div><p className="text-xl font-bold text-[var(--text)] tabular-nums">{counts.needsReview}</p><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Needs Review</p></div>
        </div>
        <div className="card flex items-center gap-3 p-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-muted)]"><Users size={18} /></div>
          <div><p className="text-xl font-bold text-[var(--text)] tabular-nums">{counts.unmatched}</p><p className="text-[11.5px] font-medium text-[var(--text-muted)]">Unmatched</p></div>
        </div>
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] p-4">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((s) => (
              <Link
                key={s.value}
                href={`/financing-applications${s.value ? `?status=${s.value}` : ""}`}
                className={cn(
                  "rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
                  status === s.value ? "bg-[var(--brand)] text-white" : "border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                )}
              >
                {s.label}
              </Link>
            ))}
          </div>
          <form action="/financing-applications" className="flex gap-2">
            {status && <input type="hidden" name="status" value={status} />}
            <input name="q" defaultValue={sp.q} placeholder="Search name or phone…" className="input" />
            <button type="submit" className="btn btn-secondary btn-sm">Search</button>
          </form>
        </div>
        <div className="divide-y divide-[var(--border)]">
          {items.length === 0 && <p className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">No submissions yet.</p>}
          {items.map((item) => <FinancingApplicationRow key={item.id} item={item} />)}
        </div>
      </section>
    </div>
  );
}
