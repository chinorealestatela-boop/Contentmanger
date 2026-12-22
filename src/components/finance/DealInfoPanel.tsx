"use client";

import { useActionState, useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { updateDealInfo } from "@/lib/actions/finance";
import { formatCurrency, formatDate } from "@/lib/format";
import type { SimpleActionState } from "@/lib/actions/communications";

type Deal = {
  id: string;
  dealNumber: string | null;
  financeManagerId: string | null;
  lenderId: string | null;
  approvedAmount: number | null;
  contractAmount: number | null;
  amountFinanced: number | null;
  financeDownPayment: number | null;
  interestRate: number | null;
  loanTermMonths: number | null;
  financeGross: number | null;
  submittedToLenderAt: Date | null;
  approvedByLenderAt: Date | null;
  lenderConditionsNotes: string | null;
  lender: { id: string; name: string } | null;
  financeManager: { id: string; firstName: string; lastName: string } | null;
};

export function DealInfoPanel({ deal, lenders, users, canManage }: { deal: Deal; lenders: { id: string; name: string }[]; users: { id: string; firstName: string; lastName: string }[]; canManage: boolean }) {
  const [editing, setEditing] = useState(false);

  const fields: { label: string; value: string }[] = [
    { label: "Deal #", value: deal.dealNumber ?? "—" },
    { label: "Finance Manager", value: deal.financeManager ? `${deal.financeManager.firstName} ${deal.financeManager.lastName}` : "—" },
    { label: "Lender", value: deal.lender?.name ?? "Lender Not Assigned" },
    { label: "Approved Amount", value: deal.approvedAmount != null ? formatCurrency(deal.approvedAmount) : "—" },
    { label: "Contract Amount", value: deal.contractAmount != null ? formatCurrency(deal.contractAmount) : "—" },
    { label: "Amount Financed", value: deal.amountFinanced != null ? formatCurrency(deal.amountFinanced) : "—" },
    { label: "Down Payment (Finance)", value: deal.financeDownPayment != null ? formatCurrency(deal.financeDownPayment) : "—" },
    { label: "Interest Rate", value: deal.interestRate != null ? `${deal.interestRate}%` : "—" },
    { label: "Loan Term", value: deal.loanTermMonths != null ? `${deal.loanTermMonths} mo` : "—" },
    { label: "Submitted to Lender", value: deal.submittedToLenderAt ? formatDate(deal.submittedToLenderAt) : "—" },
    { label: "Approved by Lender", value: deal.approvedByLenderAt ? formatDate(deal.approvedByLenderAt) : "—" },
    { label: "Finance Gross", value: deal.financeGross != null ? formatCurrency(deal.financeGross) : "—" },
  ];

  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-[var(--text)]">Deal & Loan Info</h2>
        {canManage && <button onClick={() => setEditing(true)} className="btn btn-secondary btn-sm"><Pencil size={13} /> Edit</button>}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
        {fields.map((f) => (
          <div key={f.label}>
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">{f.label}</p>
            <p className={`mt-0.5 text-[13px] font-medium ${f.label === "Lender" && !deal.lender ? "text-amber-700" : "text-[var(--text)]"}`}>{f.value}</p>
          </div>
        ))}
      </div>
      {deal.lenderConditionsNotes && (
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">Lender Conditions</p>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{deal.lenderConditionsNotes}</p>
        </div>
      )}

      {editing && <EditModal deal={deal} lenders={lenders} users={users} onClose={() => setEditing(false)} />}
    </div>
  );
}

function EditModal({ deal, lenders, users, onClose }: { deal: Deal; lenders: { id: string; name: string }[]; users: { id: string; firstName: string; lastName: string }[]; onClose: () => void }) {
  const [state, formAction, pending] = useActionState<SimpleActionState, FormData>(updateDealInfo, null);

  useEffect(() => {
    if (state?.success) onClose();
  }, [state, onClose]);

  const dateStr = (d: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

  return (
    <Modal title="Edit Deal & Loan Info" onClose={onClose} width="max-w-lg">
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="saleId" value={deal.id} />
        {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}

        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Deal #</label><input name="dealNumber" defaultValue={deal.dealNumber ?? ""} className="input" /></div>
          <div>
            <label className="label">Finance Manager</label>
            <select name="financeManagerId" defaultValue={deal.financeManagerId ?? ""} className="input">
              <option value="">Unassigned</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label">Lender</label>
          <select name="lenderId" defaultValue={deal.lenderId ?? ""} className="input">
            <option value="">Lender Not Assigned</option>
            {lenders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Approved Amount</label><input name="approvedAmount" type="number" step="0.01" defaultValue={deal.approvedAmount ?? ""} className="input" /></div>
          <div><label className="label">Contract Amount</label><input name="contractAmount" type="number" step="0.01" defaultValue={deal.contractAmount ?? ""} className="input" /></div>
          <div><label className="label">Amount Financed</label><input name="amountFinanced" type="number" step="0.01" defaultValue={deal.amountFinanced ?? ""} className="input" /></div>
          <div><label className="label">Down Payment</label><input name="financeDownPayment" type="number" step="0.01" defaultValue={deal.financeDownPayment ?? ""} className="input" /></div>
          <div><label className="label">Interest Rate (%)</label><input name="interestRate" type="number" step="0.01" defaultValue={deal.interestRate ?? ""} className="input" /></div>
          <div><label className="label">Loan Term (months)</label><input name="loanTermMonths" type="number" defaultValue={deal.loanTermMonths ?? ""} className="input" /></div>
          <div><label className="label">Finance Gross (optional)</label><input name="financeGross" type="number" step="0.01" defaultValue={deal.financeGross ?? ""} className="input" /></div>
          <div><label className="label">Submitted to Lender</label><input name="submittedToLenderAt" type="date" defaultValue={dateStr(deal.submittedToLenderAt)} className="input" /></div>
          <div><label className="label">Approved by Lender</label><input name="approvedByLenderAt" type="date" defaultValue={dateStr(deal.approvedByLenderAt)} className="input" /></div>
        </div>

        <div><label className="label">Lender Conditions / Notes</label><textarea name="lenderConditionsNotes" rows={2} defaultValue={deal.lenderConditionsNotes ?? ""} className="input" /></div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
