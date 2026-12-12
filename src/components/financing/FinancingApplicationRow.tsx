"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Search, CheckCircle2, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatDate } from "@/lib/format";
import {
  manuallyMatchApplication,
  dismissFinancingApplicationReview,
  searchCustomersForMatchAction,
  type SimpleActionState,
} from "@/lib/actions/financingApplications";
import type { FinancingApplicationItem } from "@/lib/queries/financingApplications";

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  PHONE_CAPTURED: { label: "Phone Captured", className: "bg-sky-100 text-sky-800" },
  MATCHED: { label: "Matched", className: "bg-emerald-100 text-emerald-800" },
  NEEDS_REVIEW: { label: "Needs Review", className: "bg-amber-100 text-amber-800" },
  UNMATCHED: { label: "Unmatched", className: "bg-[var(--bg-subtle)] text-[var(--text-muted)]" },
};

export function FinancingApplicationRow({ item }: { item: FinancingApplicationItem }) {
  const [reviewOpen, setReviewOpen] = useState(false);
  const style = STATUS_STYLE[item.status] ?? STATUS_STYLE.UNMATCHED;
  const needsAttention = item.status === "NEEDS_REVIEW" || item.status === "UNMATCHED";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style.className}`}>{style.label}</span>
          <p className="text-[13.5px] font-semibold text-[var(--text)]">{item.phone}</p>
        </div>
        {item.matchedCustomerId ? (
          <p className="text-[12px] text-[var(--text-muted)]">
            Matched to{" "}
            <Link href={`/customers/${item.matchedCustomerId}`} className="font-medium text-[var(--brand)] hover:underline">{item.matchedCustomerName}</Link>
            {item.matchedSalespersonName ? ` · owned by ${item.matchedSalespersonName}` : ""}
          </p>
        ) : (
          item.matchNote && <p className="text-[12px] text-[var(--text-muted)]">{item.matchNote}</p>
        )}
        <p className="text-[11.5px] text-[var(--text-faint)]">
          {item.vehicleLabel ? `${item.vehicleLabel} · ` : ""}Submitted {formatDate(item.createdAt)}
          {item.reviewedByName ? ` · reviewed by ${item.reviewedByName}` : ""}
        </p>
      </div>
      {needsAttention && (
        <button onClick={() => setReviewOpen(true)} className="btn btn-secondary btn-sm shrink-0">
          <Search size={13} /> Review
        </button>
      )}
      {reviewOpen && <ReviewModal item={item} onClose={() => setReviewOpen(false)} />}
    </div>
  );
}

function ReviewModal({ item, onClose }: { item: FinancingApplicationItem; onClose: () => void }) {
  const [matchState, matchAction, matchPending] = useActionState<SimpleActionState, FormData>(manuallyMatchApplication, null);
  const [dismissState, dismissAction, dismissPending] = useActionState<SimpleActionState, FormData>(dismissFinancingApplicationReview, null);
  const [query, setQuery] = useState(item.phone);
  const [results, setResults] = useState<{ id: string; name: string; phone: string | null; ownerName: string }[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if ((matchState && "success" in matchState && matchState.success) || (dismissState && "success" in dismissState && dismissState.success)) onClose();
  }, [matchState, dismissState, onClose]);

  async function runSearch() {
    setSearching(true);
    try {
      setResults(await searchCustomersForMatchAction(query));
    } finally {
      setSearching(false);
    }
  }

  return (
    <Modal title={`Review — ${item.phone}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[13px] text-[var(--text-muted)]">
          {item.matchNote ?? "Search for the customer this submission actually belongs to, or confirm there's no match."}
        </p>

        {matchState && "error" in matchState && matchState.error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{matchState.error}</p>
        )}

        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runSearch()}
            placeholder="Search by name or phone…"
            className="input flex-1"
          />
          <button type="button" onClick={runSearch} disabled={searching} className="btn btn-secondary shrink-0">
            <Search size={14} /> {searching ? "Searching…" : "Search"}
          </button>
        </div>

        {results.length > 0 && (
          <ul className="max-h-64 space-y-1.5 overflow-y-auto">
            {results.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-[var(--text)]">{c.name}</p>
                  <p className="text-[11.5px] text-[var(--text-faint)]">{c.phone ?? "no phone on file"} · owned by {c.ownerName}</p>
                </div>
                <form action={matchAction}>
                  <input type="hidden" name="applicationId" value={item.id} />
                  <input type="hidden" name="customerId" value={c.id} />
                  <button type="submit" disabled={matchPending} className="btn btn-primary btn-sm shrink-0">
                    <CheckCircle2 size={13} /> Match
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <form action={dismissAction} className="border-t border-[var(--border)] pt-3">
          <input type="hidden" name="applicationId" value={item.id} />
          <label className="label">No match — note why (optional)</label>
          <div className="mt-1 flex gap-2">
            <input name="note" placeholder="e.g. wrong number, not a real customer…" className="input flex-1" />
            <button type="submit" disabled={dismissPending} className="btn btn-ghost shrink-0">
              <X size={14} /> No Match
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
