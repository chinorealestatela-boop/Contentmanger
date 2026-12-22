"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Kanban,
  CheckSquare,
  CalendarClock,
  Car,
  ArrowLeftRight,
  MessageSquare,
  Workflow,
  XCircle,
  RefreshCcw,
  BarChart3,
  Zap,
  Settings as SettingsIcon,
  Sparkles,
  Inbox,
  DollarSign,
  Trophy,
  Landmark,
  Banknote,
  Clock,
  FileWarning,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import { navItemsForRole, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  UserPlus,
  Users,
  Kanban,
  CheckSquare,
  CalendarClock,
  Car,
  ArrowLeftRight,
  MessageSquare,
  Workflow,
  XCircle,
  RefreshCcw,
  BarChart3,
  Zap,
  Settings: SettingsIcon,
  Inbox,
  DollarSign,
  Trophy,
  Landmark,
  Banknote,
  Clock,
  FileWarning,
  AlertTriangle,
};

/** Highlights only the single best (longest) matching nav item for the
 * current path — without this, a nested route like /finance-tracker/deals
 * would also light up the shorter /finance-tracker ("Finance Overview")
 * entry, since both are valid prefix matches. */
function bestMatch(navItems: NavItem[], pathname: string): string | null {
  const matchLength = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? href.length : -1);
  let best: { href: string; length: number } | null = null;
  for (const item of navItems) {
    const length = matchLength(item.href);
    if (length >= 0 && (!best || length > best.length)) best = { href: item.href, length };
  }
  return best?.href ?? null;
}

export function Sidebar({ role, onNavigate, onOpenAssistant }: { role: string; onNavigate?: () => void; onOpenAssistant?: () => void }) {
  const pathname = usePathname();
  const navItems = navItemsForRole(role);
  const activeHref = bestMatch(navItems, pathname);
  // The AI Assistant (src/lib/actions/assistant.ts) is blocked server-side
  // for Finance Manager too (its queries can see unsold leads once
  // viewAll is true) — hide the entry point here so clicking it doesn't
  // just bounce them away from whatever finance page they were on.
  const showAssistant = role !== "FINANCE_MANAGER";

  return (
    <nav className="flex h-full flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)]">
      <Link href={role === "FINANCE_MANAGER" ? "/finance-tracker" : "/dashboard"} className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand)] font-bold text-white">D</div>
        <span className="text-[15px] font-semibold text-[var(--sidebar-text-active)]">Driveline CRM</span>
      </Link>

      <div className="flex-1 overflow-y-auto scrollbar-none px-3 pb-3">
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = ICONS[item.icon];
            const active = item.href === activeHref;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors",
                    active
                      ? "bg-[var(--brand)] text-white"
                      : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-bg-hover)] hover:text-[var(--sidebar-text-active)]"
                  )}
                >
                  {Icon && <Icon size={17} strokeWidth={2} className="shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-[var(--sidebar-border)] p-3">
        {showAssistant && (
          <button
            onClick={onOpenAssistant}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-[var(--sidebar-text)] transition-colors hover:bg-[var(--sidebar-bg-hover)] hover:text-[var(--sidebar-text-active)]"
          >
            <Sparkles size={17} className="shrink-0 text-amber-400" />
            Ask AI Assistant
          </button>
        )}
      </div>
    </nav>
  );
}
