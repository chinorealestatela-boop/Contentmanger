"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Landmark, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { isValidPhone, formatPhoneInput } from "@/lib/phone";
import { submitFinancingPhone, type FinancingPhoneState } from "@/lib/actions/financingApplications";

/** Replaces the plain "Apply for Financing" link: instead of sending the
 * customer straight to H&H's site, this opens a mandatory phone-capture
 * popup first, so a salesperson doesn't lose track of an existing
 * customer just because they finished their application off-site (see
 * src/lib/actions/financingApplications.ts for what happens with the
 * number once submitted). The redirect itself still happens immediately
 * on submit — nothing here waits on anything slow. */
export function FinancingApplyButton({
  vehicleId,
  vehicleLabel,
  className,
}: {
  vehicleId?: string;
  vehicleLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <Landmark size={15} /> Apply for Financing
      </button>
      {open && <PhoneCaptureModal vehicleId={vehicleId} vehicleLabel={vehicleLabel} onClose={() => setOpen(false)} />}
    </>
  );
}

function PhoneCaptureModal({ vehicleId, vehicleLabel, onClose }: { vehicleId?: string; vehicleLabel?: string; onClose: () => void }) {
  const [state, formAction, pending] = useActionState<FinancingPhoneState, FormData>(submitFinancingPhone, null);
  const [, startTransition] = useTransition();
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (state && "success" in state && state.success) {
      window.location.href = state.redirectUrl;
    }
  }, [state]);

  const phoneValid = phone.length === 0 || isValidPhone(phone);
  const redirecting = state && "success" in state && state.success;

  return (
    <Modal title="Before You Apply!" onClose={onClose}>
      {redirecting ? (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <Loader2 size={22} className="animate-spin text-[var(--brand)]" />
          <p className="text-[13.5px] text-[var(--text-muted)]">Taking you to the financing application&hellip;</p>
        </div>
      ) : (
        <form
          action={(fd) => startTransition(() => formAction(fd))}
          className="space-y-4"
        >
          <p className="text-[13.5px] text-[var(--text-muted)]">
            Please enter your phone number below to continue to our financing application. This helps us keep your information connected to your
            sales representative.
          </p>

          {state && "error" in state && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{state.error}</p>}

          {vehicleId && <input type="hidden" name="vehicleId" value={vehicleId} />}
          {vehicleLabel && <input type="hidden" name="vehicleLabel" value={vehicleLabel} />}

          <div>
            <label className="label" htmlFor="financing-phone">Phone Number</label>
            <input
              id="financing-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              autoFocus
              value={phone}
              onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
              onBlur={() => setTouched(true)}
              placeholder="(555) 123-4567"
              className="input"
            />
            {touched && !phoneValid && <p className="mt-1 text-[12px] text-red-600">Enter a valid 10-digit US phone number.</p>}
          </div>

          <button type="submit" disabled={pending || !isValidPhone(phone)} className="btn btn-primary w-full justify-center py-2.5">
            {pending ? <Loader2 size={15} className="animate-spin" /> : null} Continue to Application
          </button>
        </form>
      )}
    </Modal>
  );
}
