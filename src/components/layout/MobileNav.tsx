"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CalendarClock, CheckSquare, Users, Menu, Trophy, Banknote, AlertTriangle, type LucideIcon } from "lucide-react";
import { mobileNavItemsForRole } from "@/lib/nav";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = { LayoutDashboard, CalendarClock, CheckSquare, Users, Menu, Trophy, Banknote, AlertTriangle };

export function MobileNav({ role, onMore }: { role: string; onMore: () => void }) {
  const pathname = usePathname();
  const items = mobileNavItemsForRole(role);
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 flex border-t border-[var(--border)] bg-[var(--bg-elevated)] pb-[env(safe-area-inset-bottom)] lg:hidden">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = pathname === item.href;
        if (item.href === "/more") {
          return (
            <button key="more" onClick={onMore} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-[var(--text-muted)]">
              {Icon && <Icon size={20} />}
              {item.label}
            </button>
          );
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium", active ? "text-[var(--brand)]" : "text-[var(--text-muted)]")}
          >
            {Icon && <Icon size={20} />}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
