import Link from "next/link";
import { User, Lock, Bell, Workflow, Tag, XCircle, Repeat, Zap, Building2, Users, Shield, Plug, Phone, ClipboardCheck } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { SettingsShell } from "@/components/settings/SettingsShell";

export default async function SettingsIndexPage() {
  const scope = await requireScope();
  const isAdmin = scope.role === "ADMIN";
  // Finance Manager gets a separate experience — these sales-pipeline
  // configuration links would otherwise point at pages that redirect
  // them away (see blockFinanceManagerFromSales), so they're left off
  // rather than showing dead-end cards.
  const isFinance = scope.role === "FINANCE_MANAGER";

  const cards = [
    { href: "/settings/profile", icon: User, label: "My Profile", desc: "Name, title, contact info." },
    { href: "/settings/password", icon: Lock, label: "Password", desc: "Change your password." },
    { href: "/settings/notifications", icon: Bell, label: "Notifications", desc: "Choose what you get notified about." },
    ...(isFinance ? [] : [
      { href: "/settings/pipeline-stages", icon: Workflow, label: "Sales Stages", desc: "Customize your pipeline." },
      { href: "/settings/lead-sources", icon: Tag, label: "Lead Sources", desc: "Manage where leads come from." },
      { href: "/settings/lost-reasons", icon: XCircle, label: "Lost Reasons", desc: "Manage lost lead reasons." },
      { href: "/follow-up-sequences", icon: Repeat, label: "Follow-Up Sequences", desc: "Automated cadences." },
      { href: "/automations", icon: Zap, label: "Automation Rules", desc: "Configure trigger-based automations." },
    ]),
    { href: "/settings/integrations", icon: Plug, label: "Integrations", desc: "Optional external connections." },
    ...(isAdmin ? [
      { href: "/settings/dealership", icon: Building2, label: "Dealership", desc: "Business profile settings." },
      { href: "/settings/users", icon: Users, label: "User Management", desc: "Manage team accounts." },
      { href: "/settings/roles", icon: Shield, label: "Roles & Permissions", desc: "Configure access levels." },
      { href: "/settings/phone-audit", icon: Phone, label: "Phone Number Audit", desc: "Find and fix numbers affected by the mask bug." },
      { href: "/settings/payment-type-audit", icon: ClipboardCheck, label: "Payment Type Audit", desc: "Find First/Pick Payments that are missing, duplicated, or possibly misfiled." },
    ] : []),
  ];

  return (
    <SettingsShell isAdmin={isAdmin} title="Settings" subtitle="Manage your account and dealership configuration.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card flex items-start gap-3 p-4 hover:shadow-md">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]"><c.icon size={17} /></span>
            <div>
              <p className="text-[13.5px] font-semibold text-[var(--text)]">{c.label}</p>
              <p className="text-[12px] text-[var(--text-muted)]">{c.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </SettingsShell>
  );
}
