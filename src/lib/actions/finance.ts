"use server";

// Finance & Funding Tracker — deal-level F&I fields live directly on Sale
// (one Sale already is one deal, per the architecture decision made with
// Chino before building this) plus three small related tables: Lender,
// StipulationTemplate (shared catalog), and Stipulation (per-deal
// checklist). Follows the same shape as the rest of src/lib/actions/*:
// zod-validated form actions, requireScope() for auth, logActivity() for
// the audit trail, revalidatePath() to refresh server-rendered views.
//
// Every write here is gated on scope.canManageFinance (Finance Manager,
// Manager, Admin) — a salesperson can READ their own deals' finance
// details (same visibility as the rest of that customer's profile) but
// can't change lender assignment, status, or stipulations. See
// src/lib/permissions.ts for the permission flag and the interview
// decisions behind this split.

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/queries/scope";
import { logActivity } from "@/lib/activity";
import { revalidatePath } from "next/cache";
import type { SimpleActionState } from "@/lib/actions/communications";
import { DEAL_STATUSES, FUNDING_STATUSES } from "@/lib/finance/constants";

async function requireFinanceWrite() {
  const scope = await requireScope();
  if (!scope.canManageFinance) return { scope, error: "Only a Finance Manager, Sales Manager, or Admin can make this change." as const };
  return { scope, error: null };
}

function revalidateDeal(saleId: string) {
  revalidatePath("/finance-tracker");
  revalidatePath(`/finance-tracker/${saleId}`);
}

// ── Deal info (lender, deal number, finance manager, loan numbers) ──────

const dealInfoSchema = z.object({
  saleId: z.string().min(1),
  dealNumber: z.string().optional(),
  financeManagerId: z.string().optional(),
  lenderId: z.string().optional(),
  approvedAmount: z.coerce.number().optional(),
  contractAmount: z.coerce.number().optional(),
  amountFinanced: z.coerce.number().optional(),
  financeDownPayment: z.coerce.number().optional(),
  interestRate: z.coerce.number().optional(),
  loanTermMonths: z.coerce.number().int().optional(),
  financeGross: z.coerce.number().optional(),
  submittedToLenderAt: z.string().optional(),
  approvedByLenderAt: z.string().optional(),
  lenderConditionsNotes: z.string().optional(),
});

export async function updateDealInfo(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { scope, error } = await requireFinanceWrite();
  if (error) return { error };

  const raw = Object.fromEntries(formData.entries());
  const parsed = dealInfoSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form and try again." };
  const d = parsed.data;

  const sale = await prisma.sale.findUnique({ where: { id: d.saleId } });
  if (!sale) return { error: "That deal no longer exists." };

  if (d.lenderId) {
    const lender = await prisma.lender.findUnique({ where: { id: d.lenderId } });
    if (!lender) return { error: "That lender no longer exists." };
  }

  await prisma.sale.update({
    where: { id: d.saleId },
    data: {
      dealNumber: d.dealNumber || null,
      financeManagerId: d.financeManagerId || null,
      lenderId: d.lenderId || null,
      approvedAmount: d.approvedAmount ?? null,
      contractAmount: d.contractAmount ?? null,
      amountFinanced: d.amountFinanced ?? null,
      financeDownPayment: d.financeDownPayment ?? null,
      interestRate: d.interestRate ?? null,
      loanTermMonths: d.loanTermMonths ?? null,
      financeGross: d.financeGross ?? null,
      submittedToLenderAt: d.submittedToLenderAt ? new Date(d.submittedToLenderAt) : null,
      approvedByLenderAt: d.approvedByLenderAt ? new Date(d.approvedByLenderAt) : null,
      lenderConditionsNotes: d.lenderConditionsNotes || null,
    },
  });

  const lenderChanged = (sale.lenderId ?? "") !== (d.lenderId ?? "");
  await logActivity({
    customerId: sale.customerId,
    leadId: sale.leadId,
    type: "DEAL_UPDATED",
    description: `Deal info updated${lenderChanged ? (d.lenderId ? " — lender assigned" : " — lender removed") : ""}.`,
    actorId: scope.userId,
    metadata: { saleId: d.saleId },
  });

  revalidateDeal(d.saleId);
  return { success: "Saved." };
}

// ── Deal / booking / funding status — three independent fields ──────────

const statusSchema = z.object({ saleId: z.string().min(1), dealStatus: z.string().min(1) });

export async function updateDealStatus(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { scope, error } = await requireFinanceWrite();
  if (error) return { error };

  const parsed = statusSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Missing deal or status." };
  if (!DEAL_STATUSES.some((s) => s.value === parsed.data.dealStatus)) return { error: "Not a recognized deal status." };

  const sale = await prisma.sale.findUnique({ where: { id: parsed.data.saleId } });
  if (!sale) return { error: "That deal no longer exists." };

  await prisma.sale.update({
    where: { id: parsed.data.saleId },
    data: {
      dealStatus: parsed.data.dealStatus,
      ...(parsed.data.dealStatus === "CONTRACT_SIGNED" ? { contractSignedAt: new Date() } : {}),
    },
  });
  const label = DEAL_STATUSES.find((s) => s.value === parsed.data.dealStatus)?.label ?? parsed.data.dealStatus;
  await logActivity({
    customerId: sale.customerId,
    leadId: sale.leadId,
    type: "DEAL_STATUS_CHANGED",
    description: `Deal status changed to "${label}".`,
    actorId: scope.userId,
    metadata: { saleId: parsed.data.saleId },
  });

  revalidateDeal(parsed.data.saleId);
  return { success: "Saved." };
}

const bookingSchema = z.object({ saleId: z.string().min(1), isBooked: z.enum(["true", "false"]) });

export async function updateBookingStatus(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { scope, error } = await requireFinanceWrite();
  if (error) return { error };

  const parsed = bookingSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Missing deal or booking status." };

  const sale = await prisma.sale.findUnique({ where: { id: parsed.data.saleId } });
  if (!sale) return { error: "That deal no longer exists." };

  const isBooked = parsed.data.isBooked === "true";
  await prisma.sale.update({
    where: { id: parsed.data.saleId },
    data: { isBooked, bookedAt: isBooked ? new Date() : null },
  });
  await logActivity({
    customerId: sale.customerId,
    leadId: sale.leadId,
    type: "DEAL_STATUS_CHANGED",
    description: isBooked ? "Deal marked Booked." : "Deal marked Not Booked.",
    actorId: scope.userId,
    metadata: { saleId: parsed.data.saleId },
  });

  revalidateDeal(parsed.data.saleId);
  return { success: "Saved." };
}

const fundingSchema = z.object({
  saleId: z.string().min(1),
  fundingStatus: z.string().min(1),
  expectedFundingAmount: z.coerce.number().optional(),
  actualFundedAmount: z.coerce.number().optional(),
  fundedAt: z.string().optional(),
});

export async function updateFundingStatus(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { scope, error } = await requireFinanceWrite();
  if (error) return { error };

  const parsed = fundingSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Missing deal or funding status." };
  const d = parsed.data;
  if (!FUNDING_STATUSES.some((s) => s.value === d.fundingStatus)) return { error: "Not a recognized funding status." };

  // Never let a deal be marked funded without an actual funded amount on
  // file (Phase 6: "Never falsely mark a deal funded without verified
  // funding information").
  if ((d.fundingStatus === "FULLY_FUNDED" || d.fundingStatus === "PARTIALLY_FUNDED") && !d.actualFundedAmount) {
    return { error: "Enter the actual amount funded before marking this deal Fully or Partially Funded." };
  }

  const sale = await prisma.sale.findUnique({ where: { id: d.saleId } });
  if (!sale) return { error: "That deal no longer exists." };

  await prisma.sale.update({
    where: { id: d.saleId },
    data: {
      fundingStatus: d.fundingStatus,
      expectedFundingAmount: d.expectedFundingAmount ?? null,
      actualFundedAmount: d.actualFundedAmount ?? null,
      fundedAt: d.fundingStatus === "FULLY_FUNDED" ? (d.fundedAt ? new Date(d.fundedAt) : new Date()) : d.fundedAt ? new Date(d.fundedAt) : null,
    },
  });

  const label = FUNDING_STATUSES.find((s) => s.value === d.fundingStatus)?.label ?? d.fundingStatus;
  await logActivity({
    customerId: sale.customerId,
    leadId: sale.leadId,
    type: "DEAL_FUNDING_UPDATED",
    description: `Funding status changed to "${label}"${d.actualFundedAmount ? ` — $${d.actualFundedAmount.toLocaleString()} funded` : ""}.`,
    actorId: scope.userId,
    metadata: { saleId: d.saleId },
  });

  revalidateDeal(d.saleId);
  return { success: "Saved." };
}

// ── Lender directory ──────────────────────────────────────────────────

const lenderSchema = z.object({
  lenderId: z.string().optional(),
  name: z.string().min(1, "Enter the lender's name."),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional(),
  notes: z.string().optional(),
});

export async function saveLender(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { error } = await requireFinanceWrite();
  if (error) return { error };

  const parsed = lenderSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form and try again." };
  const d = parsed.data;

  const data = {
    name: d.name,
    contactName: d.contactName || null,
    phone: d.phone || null,
    email: d.email || null,
    website: d.website || null,
    notes: d.notes || null,
  };

  try {
    if (d.lenderId) {
      await prisma.lender.update({ where: { id: d.lenderId }, data });
    } else {
      await prisma.lender.create({ data });
    }
  } catch {
    return { error: "A lender with that name already exists." };
  }

  revalidatePath("/finance-tracker/lenders");
  revalidatePath("/finance-tracker");
  return { success: "Saved." };
}

export async function setLenderActive(lenderId: string, active: boolean) {
  const { error } = await requireFinanceWrite();
  if (error) return;
  await prisma.lender.update({ where: { id: lenderId }, data: { active } });
  revalidatePath("/finance-tracker/lenders");
}

// ── Stipulations (per-deal checklist) ────────────────────────────────────

const addStipulationSchema = z.object({ saleId: z.string().min(1), name: z.string().min(1, "Enter a document name.") });

export async function addStipulation(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { scope, error } = await requireFinanceWrite();
  if (error) return { error };

  const parsed = addStipulationSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a document name." };

  const sale = await prisma.sale.findUnique({ where: { id: parsed.data.saleId } });
  if (!sale) return { error: "That deal no longer exists." };

  await prisma.stipulation.create({
    data: { saleId: parsed.data.saleId, name: parsed.data.name, requestedAt: new Date(), outstanding: true },
  });
  await logActivity({
    customerId: sale.customerId,
    leadId: sale.leadId,
    type: "STIPULATION_ADDED",
    description: `Stipulation requested: ${parsed.data.name}.`,
    actorId: scope.userId,
    metadata: { saleId: parsed.data.saleId },
  });

  revalidateDeal(parsed.data.saleId);
  return { success: "Added." };
}

const updateStipulationSchema = z.object({
  stipulationId: z.string().min(1),
  receivedAt: z.string().optional(),
  verifiedAt: z.string().optional(),
  submittedToLenderAt: z.string().optional(),
  lenderAccepted: z.enum(["true", "false", "unknown"]).optional(),
  notes: z.string().optional(),
});

export async function updateStipulation(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { scope, error } = await requireFinanceWrite();
  if (error) return { error };

  const parsed = updateStipulationSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Missing stipulation." };
  const d = parsed.data;

  const stip = await prisma.stipulation.findUnique({ where: { id: d.stipulationId }, include: { sale: true } });
  if (!stip) return { error: "That stipulation no longer exists." };

  const receivedAt = d.receivedAt ? new Date(d.receivedAt) : stip.receivedAt;
  const verifiedAt = d.verifiedAt ? new Date(d.verifiedAt) : stip.verifiedAt;
  const lenderAccepted = d.lenderAccepted === undefined ? stip.lenderAccepted : d.lenderAccepted === "unknown" ? null : d.lenderAccepted === "true";
  const outstanding = !(receivedAt && verifiedAt && lenderAccepted === true);

  await prisma.stipulation.update({
    where: { id: d.stipulationId },
    data: {
      receivedAt,
      verifiedAt,
      submittedToLenderAt: d.submittedToLenderAt ? new Date(d.submittedToLenderAt) : stip.submittedToLenderAt,
      lenderAccepted,
      notes: d.notes !== undefined ? d.notes || null : stip.notes,
      outstanding,
    },
  });

  await logActivity({
    customerId: stip.sale.customerId,
    leadId: stip.sale.leadId,
    type: "STIPULATION_UPDATED",
    description: `Stipulation "${stip.name}" updated${!outstanding ? " — satisfied" : ""}.`,
    actorId: scope.userId,
    metadata: { saleId: stip.saleId, stipulationId: stip.id },
  });

  revalidateDeal(stip.saleId);
  return { success: "Saved." };
}

export async function deleteStipulation(stipulationId: string) {
  const { scope, error } = await requireFinanceWrite();
  if (error) return;

  const stip = await prisma.stipulation.findUnique({ where: { id: stipulationId }, include: { sale: true } });
  if (!stip) return;

  await prisma.stipulation.delete({ where: { id: stipulationId } });
  await logActivity({
    customerId: stip.sale.customerId,
    leadId: stip.sale.leadId,
    type: "STIPULATION_UPDATED",
    description: `Stipulation "${stip.name}" removed.`,
    actorId: scope.userId,
    metadata: { saleId: stip.saleId },
  });

  revalidateDeal(stip.saleId);
}

// ── Stipulation template catalog ─────────────────────────────────────────

const templateSchema = z.object({ name: z.string().min(1, "Enter a document name.") });

export async function addStipulationTemplate(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const { error } = await requireFinanceWrite();
  if (error) return { error };

  const parsed = templateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a document name." };

  try {
    await prisma.stipulationTemplate.create({ data: { name: parsed.data.name } });
  } catch {
    return { error: "That document type is already in the catalog." };
  }

  revalidatePath("/finance-tracker");
  return { success: "Added." };
}

const DEFAULT_STIPULATION_TEMPLATES = [
  "Proof of Income",
  "Recent Pay Stubs",
  "Bank Statements",
  "Proof of Residence",
  "Utility Bill",
  "Proof of Insurance",
  "Driver's License",
  "References",
  "Employment Verification",
  "Down Payment Verification",
];

/** Lazily seeds the shared stipulation catalog the first time it's read —
 * same idempotent ensure-on-read pattern as the SMS templates in
 * src/lib/payments/templates.ts — so this works on a database that was
 * seeded before the Finance & Funding Tracker existed. */
export async function ensureDefaultStipulationTemplates() {
  const count = await prisma.stipulationTemplate.count();
  if (count > 0) return;
  await prisma.stipulationTemplate.createMany({
    data: DEFAULT_STIPULATION_TEMPLATES.map((name, i) => ({ name, order: i })),
  });
}
