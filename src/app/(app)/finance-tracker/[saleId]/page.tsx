import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Mail, Phone, MapPin } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getDealDetail, getLenders, getFinanceUsers } from "@/lib/queries/finance";
import { ensureDefaultStipulationTemplates } from "@/lib/actions/finance";
import { prisma } from "@/lib/prisma";
import { DealInfoPanel } from "@/components/finance/DealInfoPanel";
import { DealStatusPanel } from "@/components/finance/DealStatusPanel";
import { StipulationChecklist } from "@/components/finance/StipulationChecklist";
import { DealPaymentTracker } from "@/components/finance/DealPaymentTracker";
import { ActivityTimeline } from "@/components/customers/ActivityTimeline";
import { formatCurrency, formatDate } from "@/lib/format";

export const metadata = { title: "Deal | Finance & Funding Tracker" };

export default async function DealDetailPage({ params }: { params: Promise<{ saleId: string }> }) {
  const scope = await requireScope();
  const { saleId } = await params;

  await ensureDefaultStipulationTemplates();
  const [detail, lenders, users, templates] = await Promise.all([
    getDealDetail(saleId, scope),
    getLenders(),
    getFinanceUsers(),
    prisma.stipulationTemplate.findMany({ where: { active: true }, orderBy: { order: "asc" }, select: { name: true } }),
  ]);
  if (!detail) notFound();

  const { sale, activity, plans, firstPayments } = detail;
  const vehicleLabel = `${sale.vehicle.year} ${sale.vehicle.make} ${sale.vehicle.model}`;
  const customerName = `${sale.customer.firstName} ${sale.customer.lastName}`;
  // The full customer profile (/customers/[id]) is blocked server-side for
  // Finance Manager (see blockFinanceManagerFromSales) — this is their
  // equivalent "customer finance file," so don't link somewhere they'd
  // immediately bounce back from.
  const canSeeFullProfile = scope.role !== "FINANCE_MANAGER";

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <Link href="/finance-tracker/deals" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--brand)]">
        <ChevronLeft size={15} /> Back to Sold Deals
      </Link>

      <div className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[18px] font-bold text-[var(--text)]">
              {canSeeFullProfile ? <Link href={`/customers/${sale.customerId}`} className="hover:underline">{customerName}</Link> : customerName}
            </p>
            <p className="text-[13px] text-[var(--text-muted)]">{vehicleLabel} · Stock #{sale.vehicle.stockNumber} · VIN {sale.vehicle.vin}</p>
            <p className="text-[12px] text-[var(--text-faint)]">Sold {formatDate(sale.saleDate)} by {sale.salesperson.firstName} {sale.salesperson.lastName} · {formatCurrency(sale.salePrice)}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">Customer Information</p>
            <div className="space-y-1 text-[12.5px] text-[var(--text)]">
              {sale.customer.phone && <p className="flex items-center gap-1.5"><Phone size={12} className="text-[var(--text-faint)]" /> {sale.customer.phone}</p>}
              {sale.customer.email && <p className="flex items-center gap-1.5"><Mail size={12} className="text-[var(--text-faint)]" /> {sale.customer.email}</p>}
              {(sale.customer.address || sale.customer.city) && (
                <p className="flex items-center gap-1.5">
                  <MapPin size={12} className="text-[var(--text-faint)]" />
                  {[sale.customer.address, sale.customer.city, sale.customer.state, sale.customer.zip].filter(Boolean).join(", ")}
                </p>
              )}
              {!sale.customer.phone && !sale.customer.email && !sale.customer.address && <p className="text-[var(--text-faint)]">No contact details on file.</p>}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">Vehicle Information</p>
            <div className="space-y-1 text-[12.5px] text-[var(--text)]">
              <p>{sale.vehicle.year} {sale.vehicle.make} {sale.vehicle.model}{sale.vehicle.trim ? ` ${sale.vehicle.trim}` : ""}</p>
              <p className="text-[var(--text-muted)]">{sale.vehicle.mileage.toLocaleString()} miles</p>
            </div>
          </div>
        </div>
      </div>

      <DealStatusPanel deal={sale} canManage={scope.canManageFinance} />
      <DealInfoPanel deal={sale} lenders={lenders} users={users} canManage={scope.canManageFinance} />
      <DealPaymentTracker customerName={customerName} plans={plans} firstPayments={firstPayments} />
      <StipulationChecklist saleId={sale.id} stipulations={sale.stipulations} templates={templates.map((t) => t.name)} canManage={scope.canManageFinance} />

      <div className="card p-5">
        <h2 className="mb-3 text-[15px] font-semibold text-[var(--text)]">Activity</h2>
        <ActivityTimeline activities={activity} />
      </div>
    </div>
  );
}
