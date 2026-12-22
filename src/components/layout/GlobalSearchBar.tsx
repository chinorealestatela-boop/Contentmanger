"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function GlobalSearchBar({ className, role }: { className?: string; role?: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  // Finance Manager's /search is blocked server-side (it spans unsold
  // leads/prospects) — send them to the Sold Deals search instead, so the
  // header box still does something useful rather than just bouncing them.
  const isFinance = role === "FINANCE_MANAGER";

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (!q.trim()) return;
        router.push(isFinance ? `/finance-tracker/deals?q=${encodeURIComponent(q.trim())}` : `/search?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          placeholder={isFinance ? "Search sold deals, phone, VIN, stock #…" : "Search customers, phone, VIN, stock #…"}
          className="input pl-9"
        />
      </div>
    </form>
  );
}
