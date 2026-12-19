import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getDealDetail, getLenders, getFinanceUsers } from "@/lib/queries/finance";
import { ensureDefaultStipulationTemplates } from "@/lib/actions/finance";
import { prisma } from "@/lib/prisma";
import { DealInfoPanel } from "@/components/finance/DealInfoPanel";
import { DealStatusPanel } from "@/components/finance/DealStatusPanel";
import { StipulationChecklist } from "@/components/finance/StipulationChecklist";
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

  const { sale, activity } = detail;
  const vehicleLabel = `${sale.vehicle.year} ${sale.vehicle.make} ${sale.vehicle.model}`;

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <Link href="/finance-tracker" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--brand)]">
        <ChevronLeft size={15} /> Back to Finance & Funding Tracker
      </Link>

      <div className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[18px] font-bold text-[var(--text)]">
              <Link href={`/customers/${sale.customerId}`} className="hover:underline">{sale.customer.firstName} {sale.customer.lastName}</Link>
            </p>
            <p className="text-[13px] text-[var(--text-muted)]">{vehicleLabel} · Stock #{sale.vehicle.stockNumber} · VIN {sale.vehicle.vin}</p>
            <p className="text-[12px] text-[var(--text-faint)]">Sold {formatDate(sale.saleDate)} by {sale.salesperson.firstName} {sale.salesperson.lastName} · {formatCurrency(sale.salePrice)}</p>
          </div>
        </div>
      </div>

      <DealStatusPanel deal={sale} canManage={scope.canManageFinance} />
      <DealInfoPanel deal={sale} lenders={lenders} users={users} canManage={scope.canManageFinance} />
      <StipulationChecklist saleId={sale.id} stipulations={sale.stipulations} templates={templates.map((t) => t.name)} canManage={scope.canManageFinance} />

      <div className="card p-5">
        <h2 className="mb-3 text-[15px] font-semibold text-[var(--text)]">Activity</h2>
        <ActivityTimeline activities={activity} />
      </div>
    </div>
  );
}
