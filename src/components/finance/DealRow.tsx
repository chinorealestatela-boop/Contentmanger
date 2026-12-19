import Link from "next/link";
import { formatDate } from "@/lib/format";
import { dealStatusMeta, fundingStatusMeta } from "@/lib/finance/constants";
import type { DealListItem } from "@/lib/queries/finance";

export function StatusPill({ label, color }: { label: string; color: string }) {
  return (
    <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: `${color}1a`, color }}>
      {label}
    </span>
  );
}

export function DealRow({ item }: { item: DealListItem }) {
  const deal = dealStatusMeta(item.dealStatus);
  const funding = fundingStatusMeta(item.fundingStatus);

  return (
    <Link href={`/finance-tracker/${item.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-[13.5px] font-semibold text-[var(--text)]">{item.customerName}</p>
          {item.dealNumber && <span className="text-[11.5px] text-[var(--text-faint)]">· Deal #{item.dealNumber}</span>}
        </div>
        <p className="text-[12px] text-[var(--text-muted)]">
          {item.vehicleLabel} · Stock #{item.stockNumber} · Sold {formatDate(item.saleDate)} by {item.salespersonName}
        </p>
        <p className="text-[11.5px] text-[var(--text-faint)]">
          {item.lenderName ? `Lender: ${item.lenderName}` : "Lender Not Assigned"}
          {item.financeManagerName ? ` · F&I: ${item.financeManagerName}` : ""}
          {item.outstandingStipulations > 0 ? ` · ${item.outstandingStipulations} outstanding stipulation${item.outstandingStipulations === 1 ? "" : "s"}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <StatusPill label={deal.label} color={deal.color} />
        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${item.isBooked ? "bg-emerald-100 text-emerald-800" : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"}`}>
          {item.isBooked ? "Booked" : "Not Booked"}
        </span>
        <StatusPill label={funding.label} color={funding.color} />
      </div>
    </Link>
  );
}
