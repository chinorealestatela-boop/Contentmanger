"use server";

// Financing Application Tracker — captures a customer's phone number
// before they leave the CRM's public site for H&H's own financing
// application page, so a salesperson doesn't lose track of a customer
// who already exists in this CRM just because they finished applying
// off-site. Two actions:
//
// 1. submitFinancingPhone — public, unauthenticated (same trust model as
//    src/lib/actions/vehicleInquiry.ts: no requireScope(), every input
//    validated here). Called from the phone-capture popup.
// 2. manuallyMatchApplication / dismissFinancingApplicationReview —
//    authenticated, for the staff-facing review tool on the Financing
//    Applications dashboard.
//
// IMPORTANT — what this deliberately does NOT do: there is no live API
// or webhook integration with DealerCenter or with H&H's application
// site anywhere in this codebase (verified before building this; every
// other "DealerCenter" reference in the app is CSV-import parsing, not a
// live connection). Matching only ever happens against this CRM's own
// Customer records by phone number, and a match NEVER changes who a
// customer or lead is assigned to — it only links this record to the
// existing customer/lead so staff can see the relationship. An
// ambiguous or missing match is left for a person to resolve by hand,
// never guessed and never auto-written as a competing ownership claim.

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/queries/scope";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { logActivity } from "@/lib/activity";
import { findActiveLeadForCustomer } from "@/lib/actions/booking";
import { recomputeLeadScore } from "@/lib/scoring-engine";
import { searchCustomersForMatch } from "@/lib/queries/financingApplications";
import { revalidatePath } from "next/cache";

// Not exported — a "use server" file may only export async functions (and
// types), so this plain constant has to stay internal to this module.
const HH_APPLY_URL = "https://www.hnhautosales.com/apply-online/";

export type FinancingPhoneState = { error: string } | { success: true; redirectUrl: string; trackingId: string } | null;

const submitSchema = z.object({
  phone: z.string().min(1, "Enter your phone number."),
  vehicleId: z.string().optional(),
  vehicleLabel: z.string().optional(),
});

export async function submitFinancingPhone(_prev: FinancingPhoneState, formData: FormData): Promise<FinancingPhoneState> {
  const raw = Object.fromEntries(formData.entries());
  const parsed = submitSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form and try again." };
  const d = parsed.data;

  if (!isValidPhone(d.phone)) return { error: "Enter a valid 10-digit phone number." };
  const normalizedPhone = normalizePhone(d.phone);

  const matches = normalizedPhone ? await prisma.customer.findMany({ where: { phone: normalizedPhone } }) : [];

  let status: "MATCHED" | "NEEDS_REVIEW" | "UNMATCHED";
  let matchedCustomerId: string | null = null;
  let matchedLeadId: string | null = null;
  let matchNote: string | null = null;

  if (matches.length === 1) {
    status = "MATCHED";
    matchedCustomerId = matches[0].id;
    const lead = await findActiveLeadForCustomer(matches[0].id);
    matchedLeadId = lead?.id ?? null;
  } else if (matches.length > 1) {
    status = "NEEDS_REVIEW";
    matchNote = `${matches.length} existing customers share this phone number — a person needs to confirm which one this is.`;
  } else {
    status = "UNMATCHED";
    matchNote = "No existing customer found with this phone number.";
  }

  const application = await prisma.financingApplication.create({
    data: {
      phone: d.phone,
      normalizedPhone,
      vehicleId: d.vehicleId || undefined,
      vehicleLabel: d.vehicleLabel || undefined,
      status,
      matchedCustomerId,
      matchedLeadId,
      matchNote,
    },
  });

  if (status === "MATCHED" && matchedCustomerId) {
    if (matchedLeadId) {
      await prisma.lead.update({ where: { id: matchedLeadId }, data: { financingRequestedAt: new Date() } });
      await recomputeLeadScore(matchedLeadId);
    }
    await logActivity({
      customerId: matchedCustomerId,
      leadId: matchedLeadId,
      type: "FINANCING_APPLICATION_SUBMITTED",
      description: `Customer submitted a financing application via the Apply for Financing link (tracking ID ${application.id}). Phone used: ${d.phone}.`,
      metadata: { financingApplicationId: application.id },
    });
  }

  revalidatePath("/financing-applications");

  return { success: true, redirectUrl: HH_APPLY_URL, trackingId: application.id };
}

/** Thin "use server" wrapper so the manual-match picker (a client
 * component) can call this without importing prisma directly. */
export async function searchCustomersForMatchAction(q: string) {
  await requireScope();
  return searchCustomersForMatch(q);
}

export type SimpleActionState = { error?: string; success?: string } | null;

/** Staff-facing manual match: links an UNMATCHED or NEEDS_REVIEW
 * application to the customer a person has confirmed it's actually for.
 * Never called automatically — the whole point is a human looked at it
 * first. */
export async function manuallyMatchApplication(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const scope = await requireScope();

  const applicationId = formData.get("applicationId");
  const customerId = formData.get("customerId");
  if (typeof applicationId !== "string" || typeof customerId !== "string" || !applicationId || !customerId) {
    return { error: "Missing application or customer." };
  }

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) return { error: "That customer no longer exists." };

  const application = await prisma.financingApplication.findUnique({ where: { id: applicationId } });
  if (!application) return { error: "That application no longer exists." };

  const lead = await findActiveLeadForCustomer(customerId);

  await prisma.financingApplication.update({
    where: { id: applicationId },
    data: {
      status: "MATCHED",
      matchedCustomerId: customerId,
      matchedLeadId: lead?.id ?? null,
      matchNote: "Manually matched by a staff member after review.",
      reviewedById: scope.userId,
      reviewedAt: new Date(),
    },
  });

  if (lead) {
    await prisma.lead.update({ where: { id: lead.id }, data: { financingRequestedAt: new Date() } });
    await recomputeLeadScore(lead.id);
  }

  await logActivity({
    customerId,
    leadId: lead?.id ?? null,
    type: "FINANCING_APPLICATION_SUBMITTED",
    description: `Financing application (tracking ID ${applicationId}) manually matched to this customer.`,
    actorId: scope.userId,
    metadata: { financingApplicationId: applicationId },
  });

  revalidatePath("/financing-applications");
  return { success: "Matched." };
}

/** Marks a NEEDS_REVIEW or UNMATCHED application as looked-at with no
 * match found — keeps it out of the "needs attention" count without
 * pretending it's linked to anyone. */
export async function dismissFinancingApplicationReview(_prev: SimpleActionState, formData: FormData): Promise<SimpleActionState> {
  const scope = await requireScope();
  const applicationId = formData.get("applicationId");
  const note = formData.get("note");
  if (typeof applicationId !== "string" || !applicationId) return { error: "Missing application." };

  const application = await prisma.financingApplication.findUnique({ where: { id: applicationId } });
  if (!application) return { error: "That application no longer exists." };

  await prisma.financingApplication.update({
    where: { id: applicationId },
    data: {
      status: "UNMATCHED",
      matchNote: typeof note === "string" && note.trim() ? note.trim() : "Reviewed — no matching customer found.",
      reviewedById: scope.userId,
      reviewedAt: new Date(),
    },
  });

  revalidatePath("/financing-applications");
  return { success: "Saved." };
}
