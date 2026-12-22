import Link from "next/link";
import { Banknote, FileWarning, Clock, AlertCircle, CalendarClock, PenLine, Hourglass, type LucideIcon } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getFinanceAlerts, type FinanceAlertItem } from "@/lib/queries/finance";

export const metadata = { title: "Alerts & Tasks | Finance & Funding Tracker" };

export default async function FinanceAlertsPage() {
  const scope = await requireScope();
  const alerts = await getFinanceAlerts(scope);

  const sections: { key: keyof typeof alerts; label: string; icon: LucideIcon; severity: "urgent" | "warning" | "info" }[] = [
    { key: "unfunded", label: "Not Yet Funded", icon: Banknote, severity: "urgent" },
    { key: "missingDocuments", label: "Missing Documents", icon: FileWarning, severity: "urgent" },
    { key: "pendingStipulations", label: "Pending Lender Stipulations", icon: Hourglass, severity: "warning" },
    { key: "overduePayments", label: "Customers With Overdue Payments", icon: AlertCircle, severity: "urgent" },
    { key: "upcomingPaymentDeadlines", label: "Upcoming Payment Deadlines", icon: CalendarClock, severity: "info" },
    { key: "awaitingSignatures", label: "Awaiting Signatures", icon: PenLine, severity: "warning" },
    { key: "staleDeals", label: "Sitting Too Long Without an Update", icon: Clock, severity: "warning" },
  ];

  const severityClass: Record<string, string> = {
    urgent: "border-red-200 bg-red-50",
    warning: "border-amber-200 bg-amber-50",
    info: "border-sky-200 bg-sky-50",
  };
  const iconClass: Record<string, string> = { urgent: "text-red-600", warning: "text-amber-600", info: "text-sky-600" };
  const badgeClass: Record<string, string> = { urgent: "bg-red-100 text-red-800", warning: "bg-amber-100 text-amber-800", info: "bg-sky-100 text-sky-800" };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Alerts &amp; Tasks</h1>
        <p className="text-[13.5px] text-[var(--text-muted)]">Everything that needs attention, in priority order.</p>
      </div>

      <div className="space-y-4">
        {sections.map(({ key, label, icon: Icon, severity }) => {
          const items = alerts[key] as FinanceAlertItem[];
          if (items.length === 0) return null;
          return (
            <section key={key} className={`card border ${severityClass[severity]}`}>
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <Icon size={15} className={iconClass[severity]} />
                  <h2 className="text-[14px] font-semibold text-[var(--text)]">{label}</h2>
                </div>
                <span className={`badge ${badgeClass[severity]}`}>{items.length}</span>
              </div>
              <ul className="divide-y divide-[var(--border)]">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-white/60">
                      <span className="text-[13px] font-medium text-[var(--text)]">{item.label}</span>
                      <span className="text-[11.5px] text-[var(--text-muted)]">{item.detail}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {sections.every(({ key }) => (alerts[key] as FinanceAlertItem[]).length === 0) && (
          <div className="card p-8 text-center text-[13.5px] text-[var(--text-muted)]">Nothing needs attention right now.</div>
        )}
      </div>
    </div>
  );
}
