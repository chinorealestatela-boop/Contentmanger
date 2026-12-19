"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Modal } from "@/components/ui/Modal";
import { updateDealStatus, updateBookingStatus, updateFundingStatus } from "@/lib/actions/finance";
import { DEAL_STATUSES, FUNDING_STATUSES, dealStatusMeta, fundingStatusMeta } from "@/lib/finance/constants";
import { formatCurrency } from "@/lib/format";
import type { SimpleActionState } from "@/lib/actions/communications";

type Deal = {
  id: string;
  dealStatus: string;
  isBooked: boolean;
  fundingStatus: string;
  expectedFundingAmount: number | null;
  actualFundedAmount: number | null;
  fundedAt: Date | null;
};

export function DealStatusPanel({ deal, canManage }: { deal: Deal; canManage: boolean }) {
  const [, startTransition] = useTransition();
  const [fundingModalOpen, setFundingModalOpen] = useState(false);
  const deal_ = dealStatusMeta(deal.dealStatus);
  const funding = fundingStatusMeta(deal.fundingStatus);

  function changeDealStatus(value: string) {
    const fd = new FormData();
    fd.set("saleId", deal.id);
    fd.set("dealStatus", value);
    startTransition(() => {
      void updateDealStatus(null, fd);
    });
  }

  function toggleBooked() {
    const fd = new FormData();
    fd.set("saleId", deal.id);
    fd.set("isBooked", String(!deal.isBooked));
    startTransition(() => {
      void updateBookingStatus(null, fd);
    });
  }

  return (
    <div className="card space-y-4 p-5">
      <h2 className="text-[15px] font-semibold text-[var(--text)]">Deal Status</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <p className="label">Deal / Paperwork Status</p>
          {canManage ? (
            <select defaultValue={deal.dealStatus} onChange={(e) => changeDealStatus(e.target.value)} className="input" style={{ color: deal_.color }}>
              {DEAL_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          ) : (
            <p className="text-[13.5px] font-semibold" style={{ color: deal_.color }}>{deal_.label}</p>
          )}
        </div>

        <div>
          <p className="label">Booking Status</p>
          {canManage ? (
            <button onClick={toggleBooked} className={`btn btn-sm w-full justify-center ${deal.isBooked ? "bg-emerald-100 text-emerald-800" : "btn-secondary"}`}>
              {deal.isBooked ? "Booked ✓ (click to undo)" : "Not Booked (click to mark Booked)"}
            </button>
          ) : (
            <p className={`text-[13.5px] font-semibold ${deal.isBooked ? "text-emerald-700" : "text-[var(--text-muted)]"}`}>{deal.isBooked ? "Booked" : "Not Booked"}</p>
          )}
        </div>

        <div>
          <p className="label">Funding Status</p>
          {canManage ? (
            <button onClick={() => setFundingModalOpen(true)} className="btn btn-secondary btn-sm w-full justify-center" style={{ color: funding.color }}>
              {funding.label}
            </button>
          ) : (
            <p className="text-[13.5px] font-semibold" style={{ color: funding.color }}>{funding.label}</p>
          )}
        </div>
      </div>

      {(deal.expectedFundingAmount != null || deal.actualFundedAmount != null) && (
        <p className="text-[12.5px] text-[var(--text-muted)]">
          {deal.actualFundedAmount != null ? `Funded ${formatCurrency(deal.actualFundedAmount)}` : "Not yet funded"}
          {deal.expectedFundingAmount != null ? ` of an expected ${formatCurrency(deal.expectedFundingAmount)}` : ""}
          {deal.fundedAt ? ` — ${new Date(deal.fundedAt).toLocaleDateString()}` : ""}
        </p>
      )}

      {fundingModalOpen && <FundingModal deal={deal} onClose={() => setFundingModalOpen(false)} />}
    </div>
  );
}

function FundingModal({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const [state, formAction, pending] = useActionState<SimpleActionState, FormData>(updateFundingStatus, null);
  const [fundingStatus, setFundingStatus] = useState(deal.fundingStatus);
  const needsAmount = fundingStatus === "FULLY_FUNDED" || fundingStatus === "PARTIALLY_FUNDED";

  useEffect(() => {
    if (state?.success) onClose();
  }, [state, onClose]);

  return (
    <Modal title="Update Funding Status" onClose={onClose}>
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="saleId" value={deal.id} />
        {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <div>
          <label className="label">Funding Status</label>
          <select name="fundingStatus" value={fundingStatus} onChange={(e) => setFundingStatus(e.target.value)} className="input">
            {FUNDING_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Expected Funding Amount</label><input name="expectedFundingAmount" type="number" step="0.01" defaultValue={deal.expectedFundingAmount ?? ""} className="input" /></div>
          <div>
            <label className="label">Actual Amount Funded {needsAmount && <span className="text-red-600">*</span>}</label>
            <input name="actualFundedAmount" type="number" step="0.01" required={needsAmount} defaultValue={deal.actualFundedAmount ?? ""} className="input" />
          </div>
        </div>
        <div><label className="label">Funding Date</label><input name="fundedAt" type="date" defaultValue={deal.fundedAt ? new Date(deal.fundedAt).toISOString().slice(0, 10) : ""} className="input" /></div>
        {needsAmount && <p className="text-[11.5px] text-[var(--text-faint)]">A deal can&rsquo;t be marked funded without a verified amount actually funded.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
