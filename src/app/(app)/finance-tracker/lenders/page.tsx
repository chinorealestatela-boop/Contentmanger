import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireScope } from "@/lib/queries/scope";
import { getLenders } from "@/lib/queries/finance";
import { LenderDirectory } from "@/components/finance/LenderDirectory";

export const metadata = { title: "Lender Directory | CRM" };

export default async function LenderDirectoryPage() {
  const scope = await requireScope();
  const lenders = await getLenders();

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/finance-tracker" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--brand)]">
        <ChevronLeft size={15} /> Back to Finance & Funding Tracker
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Lender Directory</h1>
        <p className="text-[13.5px] text-[var(--text-muted)]">Banks, credit unions, and other lenders a deal can be assigned to. A deal with no lender assigned shows as &ldquo;Lender Not Assigned&rdquo; — never guessed.</p>
      </div>
      <LenderDirectory lenders={lenders} canManage={scope.canManageFinance} />
    </div>
  );
}
