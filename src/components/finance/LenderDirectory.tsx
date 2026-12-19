"use client";

import { useActionState, useEffect, useState } from "react";
import { Plus, Pencil, Power } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { saveLender, setLenderActive } from "@/lib/actions/finance";
import type { SimpleActionState } from "@/lib/actions/communications";

type LenderItem = {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  notes: string | null;
  active: boolean;
  dealCount: number;
};

export function LenderDirectory({ lenders, canManage }: { lenders: LenderItem[]; canManage: boolean }) {
  const [modal, setModal] = useState<"NEW" | LenderItem | null>(null);

  return (
    <div className="space-y-3">
      {canManage && (
        <button onClick={() => setModal("NEW")} className="btn btn-primary btn-sm"><Plus size={13} /> Add Lender</button>
      )}
      <ul className="space-y-2">
        {lenders.map((l) => (
          <li key={l.id} className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${l.active ? "" : "opacity-60"}`}>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[14px] font-semibold text-[var(--text)]">{l.name}</p>
                {!l.active && <span className="badge bg-[var(--bg-subtle)] text-[var(--text-muted)]">Inactive</span>}
              </div>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                {[l.contactName, l.phone, l.email].filter(Boolean).join(" · ") || "No contact info on file"}
              </p>
              <p className="text-[11.5px] text-[var(--text-faint)]">{l.dealCount} deal{l.dealCount === 1 ? "" : "s"}</p>
            </div>
            {canManage && (
              <div className="flex shrink-0 items-center gap-1">
                <button onClick={() => setModal(l)} title="Edit" className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"><Pencil size={14} /></button>
                <button
                  onClick={() => setLenderActive(l.id, !l.active)}
                  title={l.active ? "Deactivate" : "Reactivate"}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                >
                  <Power size={14} />
                </button>
              </div>
            )}
          </li>
        ))}
        {lenders.length === 0 && <p className="py-6 text-center text-sm text-[var(--text-muted)]">No lenders on file yet.</p>}
      </ul>

      {modal === "NEW" && <LenderModal onClose={() => setModal(null)} />}
      {modal && modal !== "NEW" && <LenderModal lender={modal} onClose={() => setModal(null)} />}
    </div>
  );
}

function LenderModal({ lender, onClose }: { lender?: LenderItem; onClose: () => void }) {
  const [state, formAction, pending] = useActionState<SimpleActionState, FormData>(saveLender, null);

  useEffect(() => {
    if (state?.success) onClose();
  }, [state, onClose]);

  return (
    <Modal title={lender ? "Edit Lender" : "Add Lender"} onClose={onClose}>
      <form action={formAction} className="space-y-4">
        {lender && <input type="hidden" name="lenderId" value={lender.id} />}
        {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <div><label className="label">Lender Name</label><input name="name" required defaultValue={lender?.name} className="input" autoFocus /></div>
        <div><label className="label">Contact Name</label><input name="contactName" defaultValue={lender?.contactName ?? ""} className="input" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Phone</label><input name="phone" defaultValue={lender?.phone ?? ""} className="input" /></div>
          <div><label className="label">Email</label><input name="email" type="email" defaultValue={lender?.email ?? ""} className="input" /></div>
        </div>
        <div><label className="label">Website</label><input name="website" defaultValue={lender?.website ?? ""} className="input" /></div>
        <div><label className="label">Notes</label><textarea name="notes" rows={2} defaultValue={lender?.notes ?? ""} className="input" /></div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
