import Link from "next/link";
import { computeRemainingBalance, getPaymentDisplayStatus, PAYMENT_DISPLAY_STATUS_META } from "@/lib/payments/status";
import { formatCurrency, formatDate } from "@/lib/format";

type Payment = { id: string; amount: number; dueDate: Date; status: string; amountPaid: number; paidAt: Date | null; notes: string | null; paidToName?: string | null };
type Plan = { id: string; totalRequired: number; amountPaidUpfront: number; payments: Payment[] };

/** Read-only summary of this customer's existing Pick/First payments
 * (src/lib/actions/payments.ts) — down payment, remaining down payment,
 * and the scheduled pick/first installments, kept as separate, clearly
 * labeled figures rather than one combined balance (per the Finance
 * Manager redesign). Actually marking something paid/editing a payment
 * still happens from /payments or the customer profile — this is just
 * visibility, not a second place to manage the same data. */
export function DealPaymentTracker({ customerName, plans, firstPayments }: { customerName: string; plans: Plan[]; firstPayments: Payment[] }) {
  const hasAnything = plans.length > 0 || firstPayments.length > 0;

  return (
    <div className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-[var(--text)]">Payment Tracker</h2>
        <Link href={`/payments?customer=${encodeURIComponent(customerName)}`} className="text-[12px] font-medium text-[var(--brand)] hover:underline">Manage payments</Link>
      </div>

      {!hasAnything && <p className="text-[13px] text-[var(--text-muted)]">No down payment plan or first payment on file for this customer yet.</p>}

      {plans.map((plan) => {
        const remaining = computeRemainingBalance(plan);
        return (
          <div key={plan.id} className="rounded-lg border border-[var(--border)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12.5px] font-semibold text-[var(--text)]">Down Payment / Pick Payments</p>
              <p className="text-[12px] text-[var(--text-muted)]">
                {formatCurrency(plan.amountPaidUpfront)} collected at signing of {formatCurrency(plan.totalRequired)} agreed
                {remaining > 0 ? <span className="font-medium text-amber-700"> — {formatCurrency(remaining)} remaining</span> : <span className="font-medium text-emerald-700"> — paid in full</span>}
              </p>
            </div>
            {plan.payments.length > 0 && (
              <ul className="mt-2 space-y-1">
                {plan.payments.map((p) => (
                  <PaymentLine key={p.id} payment={p} tone="#16A34A" />
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {firstPayments.length > 0 && (
        <div className="rounded-lg border border-[var(--border)] p-3">
          <p className="mb-2 text-[12.5px] font-semibold text-[var(--text)]">First Payment (Bank / Lender)</p>
          <ul className="space-y-1">
            {firstPayments.map((p) => (
              <PaymentLine key={p.id} payment={p} tone="#DC2626" />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PaymentLine({ payment, tone }: { payment: Payment; tone: string }) {
  const display = getPaymentDisplayStatus(payment);
  const meta = PAYMENT_DISPLAY_STATUS_META[display];
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
      <span style={{ color: tone }} className="font-medium">
        {formatCurrency(payment.amount)} due {formatDate(payment.dueDate)}
        {payment.paidToName ? ` · to ${payment.paidToName}` : ""}
        {payment.amountPaid > 0 && payment.amountPaid < payment.amount ? ` (${formatCurrency(payment.amountPaid)} paid)` : ""}
      </span>
      <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: `${meta.color}1a`, color: meta.color }}>{meta.label}</span>
    </li>
  );
}
