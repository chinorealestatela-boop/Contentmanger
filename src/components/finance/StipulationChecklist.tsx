"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Plus, Trash2, CheckCircle2, Clock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { addStipulation, updateStipulation, deleteStipulation } from "@/lib/actions/finance";
import { formatDate } from "@/lib/format";
import type { SimpleActionState } from "@/lib/actions/communications";

type Stipulation = {
  id: string;
  name: string;
  requestedAt: Date | null;
  receivedAt: Date | null;
  verifiedAt: Date | null;
  submittedToLenderAt: Date | null;
  lenderAccepted: boolean | null;
  outstanding: boolean;
  notes: string | null;
};

export function StipulationChecklist({ saleId, stipulations, templates, canManage }: { saleId: string; stipulations: Stipulation[]; templates: string[]; canManage: boolean }) {
  const [manageTarget, setManageTarget] = useState<Stipulation | null>(null);
  const completed = stipulations.filter((s) => !s.outstanding).length;

  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-[var(--text)]">Stipulations</h2>
        <span className="badge bg-[var(--bg-subtle)] text-[var(--text-muted)]">{completed} / {stipulations.length} complete</span>
      </div>

      <ul className="divide-y divide-[var(--border)]">
        {stipulations.length === 0 && <p className="py-4 text-center text-[13px] text-[var(--text-muted)]">No stipulations requested yet.</p>}
        {stipulations.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {s.outstanding ? <Clock size={14} className="shrink-0 text-amber-600" /> : <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />}
                <p className="truncate text-[13px] font-medium text-[var(--text)]">{s.name}</p>
                {s.lenderAccepted === false && <span className="badge bg-red-100 text-red-800">Rejected by Lender</span>}
              </div>
              <p className="ml-5 text-[11.5px] text-[var(--text-faint)]">
                {s.receivedAt ? `Received ${formatDate(s.receivedAt)}` : "Not received"}
                {s.verifiedAt ? ` · Verified ${formatDate(s.verifiedAt)}` : ""}
                {s.submittedToLenderAt ? ` · Submitted ${formatDate(s.submittedToLenderAt)}` : ""}
              </p>
            </div>
            {canManage && (
              <div className="flex shrink-0 items-center gap-1">
                <button onClick={() => setManageTarget(s)} className="btn btn-secondary btn-sm">Update</button>
                <button
                  onClick={() => {
                    if (confirm(`Remove the "${s.name}" stipulation?`)) deleteStipulation(s.id);
                  }}
                  title="Remove"
                  className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {canManage && <AddStipulationForm saleId={saleId} templates={templates} />}
      {manageTarget && <ManageModal stipulation={manageTarget} onClose={() => setManageTarget(null)} />}
    </div>
  );
}

function AddStipulationForm({ saleId, templates }: { saleId: string; templates: string[] }) {
  const [state, formAction, pending] = useActionState<SimpleActionState, FormData>(addStipulation, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex gap-2 border-t border-[var(--border)] pt-3">
      <input type="hidden" name="saleId" value={saleId} />
      <input
        name="name"
        list="stipulation-templates"
        placeholder="Document name — pick from the list or type a custom one…"
        className="input flex-1"
      />
      <datalist id="stipulation-templates">
        {templates.map((t) => <option key={t} value={t} />)}
      </datalist>
      <button type="submit" disabled={pending} className="btn btn-secondary shrink-0"><Plus size={14} /> Add</button>
      {state?.error && <p className="shrink-0 self-center text-[12px] text-red-600">{state.error}</p>}
    </form>
  );
}

function ManageModal({ stipulation, onClose }: { stipulation: Stipulation; onClose: () => void }) {
  const [state, formAction, pending] = useActionState<SimpleActionState, FormData>(updateStipulation, null);

  useEffect(() => {
    if (state?.success) onClose();
  }, [state, onClose]);

  const dateStr = (d: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

  return (
    <Modal title={`Update — ${stipulation.name}`} onClose={onClose}>
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="stipulationId" value={stipulation.id} />
        {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div><label className="label">Received</label><input name="receivedAt" type="date" defaultValue={dateStr(stipulation.receivedAt)} className="input" /></div>
          <div><label className="label">Verified</label><input name="verifiedAt" type="date" defaultValue={dateStr(stipulation.verifiedAt)} className="input" /></div>
          <div><label className="label">Submitted to Lender</label><input name="submittedToLenderAt" type="date" defaultValue={dateStr(stipulation.submittedToLenderAt)} className="input" /></div>
        </div>
        <div>
          <label className="label">Lender Response</label>
          <select name="lenderAccepted" defaultValue={stipulation.lenderAccepted === null ? "unknown" : String(stipulation.lenderAccepted)} className="input">
            <option value="unknown">Hasn&rsquo;t responded yet</option>
            <option value="true">Accepted</option>
            <option value="false">Rejected — needs something else</option>
          </select>
        </div>
        <div><label className="label">Notes</label><textarea name="notes" rows={2} defaultValue={stipulation.notes ?? ""} className="input" /></div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
