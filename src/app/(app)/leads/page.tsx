import Link from "next/link";
import { Plus, Download, ScanLine } from "lucide-react";
import { requireScope, blockFinanceManagerFromSales } from "@/lib/queries/scope";
import { listLeads } from "@/lib/queries/leads";
import { prisma } from "@/lib/prisma";
import { LeadRow } from "@/components/leads/LeadRow";
import { SourceFilterSelect } from "@/components/leads/SourceFilterSelect";
import { SearchInput } from "@/components/ui/SearchInput";
import { Pagination } from "@/components/ui/Pagination";
import { TEMPERATURES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; temperature?: string; page?: string; status?: string; source?: string; sort?: string }>;
}) {
  const sp = await searchParams;
  const scope = await requireScope();
  blockFinanceManagerFromSales(scope);
  const sort = sp.sort === "newest" ? "newest" : "score";
  const [{ leads, page, pageCount, total }, sources] = await Promise.all([
    listLeads(scope, {
      q: sp.q,
      temperature: sp.temperature,
      status: sp.status,
      sourceId: sp.source,
      sort,
      page: sp.page ? Number(sp.page) : 1,
    }),
    prisma.leadSource.findMany({ orderBy: { name: "asc" } }),
  ]);

  const buildHref = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { q: sp.q, temperature: sp.temperature, status: sp.status, source: sp.source, sort: sp.sort, ...overrides };
    Object.entries(merged).forEach(([k, v]) => v && params.set(k, v));
    const qs = params.toString();
    return `/leads${qs ? `?${qs}` : ""}`;
  };

  // Export carries the same filters as the page itself (minus pagination) so
  // the CSV always matches what's currently on screen.
  const exportHref = (() => {
    const params = new URLSearchParams();
    Object.entries({ q: sp.q, temperature: sp.temperature, status: sp.status, source: sp.source, sort: sp.sort }).forEach(
      ([k, v]) => v && params.set(k, v)
    );
    const qs = params.toString();
    return `/leads/export${qs ? `?${qs}` : ""}`;
  })();

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text)]">Leads</h1>
          <p className="text-[13px] text-[var(--text-muted)]">{total} lead{total === 1 ? "" : "s"} · sorted by {sort === "newest" ? "most recent" : "lead score"}</p>
        </div>
        <div className="flex items-center gap-2">
          <a href={exportHref} className="btn btn-secondary">
            <Download size={15} /> Download CSV
          </a>
          <Link href="/leads/ai-scan" className="btn btn-secondary">
            <ScanLine size={15} /> Scan New Lead
          </Link>
          <Link href="/leads/new" className="btn btn-primary">
            <Plus size={15} /> New Lead
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form className="flex-1">
          <SearchInput defaultValue={sp.q} placeholder="Search name, phone, email…" />
        </form>
        <SourceFilterSelect
          defaultValue={sp.source ?? ""}
          sources={sources}
          currentParams={{ q: sp.q, temperature: sp.temperature, status: sp.status, sort: sp.sort }}
        />
        <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
          <Link href={buildHref({ sort: undefined, page: undefined })} className={cn("rounded-md px-2.5 py-1 text-[12px] font-semibold", sort === "score" ? "bg-[var(--brand)] text-white" : "text-[var(--text-muted)]")}>
            Top Score
          </Link>
          <Link href={buildHref({ sort: "newest", page: undefined })} className={cn("rounded-md px-2.5 py-1 text-[12px] font-semibold", sort === "newest" ? "bg-[var(--brand)] text-white" : "text-[var(--text-muted)]")}>
            Newest
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Link href={buildHref({ temperature: undefined, page: undefined })} className={cn("badge", !sp.temperature ? "bg-[var(--brand)] text-white" : "badge-neutral")}>All</Link>
        {TEMPERATURES.map((t) => (
          <Link key={t.value} href={buildHref({ temperature: t.value, page: undefined })} className={cn("badge", sp.temperature === t.value ? `badge-${t.value.toLowerCase()}` : "badge-neutral")}>
            {t.label}
          </Link>
        ))}
      </div>

      <div className="space-y-2.5">
        {leads.length === 0 && <div className="card p-10 text-center text-sm text-[var(--text-muted)]">No leads match your filters yet.</div>}
        {leads.map((lead) => <LeadRow key={lead.id} lead={lead} />)}
      </div>

      <Pagination page={page} pageCount={pageCount} buildHref={(p) => buildHref({ page: String(p) })} />
    </div>
  );
}
