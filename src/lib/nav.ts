export type NavItem = {
  label: string;
  href: string;
  icon: string; // lucide-react icon name, resolved in Sidebar
};

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
  { label: "Leads", href: "/leads", icon: "UserPlus" },
  { label: "Customers", href: "/customers", icon: "Users" },
  { label: "Pipeline", href: "/pipeline", icon: "Kanban" },
  { label: "Calendar", href: "/calendar", icon: "CalendarClock" },
  { label: "Tasks", href: "/tasks", icon: "CheckSquare" },
  { label: "Vehicles", href: "/vehicles", icon: "Car" },
  { label: "Payments", href: "/payments", icon: "DollarSign" },
  { label: "Financing Applications", href: "/financing-applications", icon: "Landmark" },
  { label: "Finance & Funding Tracker", href: "/finance-tracker", icon: "Banknote" },
  { label: "Trade-Ins", href: "/trade-ins", icon: "ArrowLeftRight" },
  { label: "Communications", href: "/communications", icon: "MessageSquare" },
  { label: "Message Log", href: "/messages", icon: "Inbox" },
  { label: "Follow-Up Sequences", href: "/follow-up-sequences", icon: "Workflow" },
  { label: "Sold Customers", href: "/sold-leads", icon: "Trophy" },
  { label: "Lost Leads", href: "/lost-leads", icon: "XCircle" },
  { label: "Reactivation", href: "/reactivation", icon: "RefreshCcw" },
  { label: "Reports", href: "/reports", icon: "BarChart3" },
  { label: "Automations", href: "/automations", icon: "Zap" },
  { label: "Settings", href: "/settings", icon: "Settings" },
];

// The Finance Manager gets an entirely separate navigation structure —
// sold deals and finance operations only, never the sales pipeline or
// unsold-prospect pages (see src/lib/queries/scope.ts's
// blockFinanceManagerFromSales, which enforces this server-side too, not
// just by hiding these links). Several of these are small, consistently-
// filtered views of the same underlying Sale data, not duplicate systems
// — see src/app/(app)/finance-tracker/**.
export const FINANCE_NAV_ITEMS: NavItem[] = [
  { label: "Finance Overview", href: "/finance-tracker", icon: "LayoutDashboard" },
  { label: "Sold Deals", href: "/finance-tracker/deals", icon: "Trophy" },
  { label: "Funding Tracker", href: "/finance-tracker/funding", icon: "Banknote" },
  { label: "Pending Approvals", href: "/finance-tracker/pending-approval", icon: "Clock" },
  { label: "Missing Documents", href: "/finance-tracker/missing-documents", icon: "FileWarning" },
  { label: "Payment Tracker", href: "/payments", icon: "DollarSign" },
  { label: "Lenders & Banks", href: "/finance-tracker/lenders", icon: "Landmark" },
  { label: "Customer Finance Files", href: "/finance-tracker/deals", icon: "Users" },
  { label: "Finance Reports", href: "/finance-tracker/reports", icon: "BarChart3" },
  { label: "Alerts & Tasks", href: "/finance-tracker/alerts", icon: "AlertTriangle" },
  { label: "Settings", href: "/settings", icon: "Settings" },
];

export function navItemsForRole(role: string): NavItem[] {
  return role === "FINANCE_MANAGER" ? FINANCE_NAV_ITEMS : NAV_ITEMS;
}

export const MOBILE_NAV_ITEMS: NavItem[] = [
  { label: "Today", href: "/dashboard", icon: "LayoutDashboard" },
  { label: "Calendar", href: "/calendar", icon: "CalendarClock" },
  { label: "Tasks", href: "/tasks", icon: "CheckSquare" },
  { label: "Customers", href: "/customers", icon: "Users" },
  { label: "More", href: "/more", icon: "Menu" },
];

export const FINANCE_MOBILE_NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/finance-tracker", icon: "LayoutDashboard" },
  { label: "Deals", href: "/finance-tracker/deals", icon: "Trophy" },
  { label: "Funding", href: "/finance-tracker/funding", icon: "Banknote" },
  { label: "Alerts", href: "/finance-tracker/alerts", icon: "AlertTriangle" },
  { label: "More", href: "/more", icon: "Menu" },
];

export function mobileNavItemsForRole(role: string): NavItem[] {
  return role === "FINANCE_MANAGER" ? FINANCE_MOBILE_NAV_ITEMS : MOBILE_NAV_ITEMS;
}
