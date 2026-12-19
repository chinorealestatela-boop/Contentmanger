// Shared status definitions for the Finance & Funding Tracker — plain
// constants, importable from both server actions ("use server" files may
// only export async functions, not plain values) and client components.
//
// Deal status, booking, and funding status are three INDEPENDENT fields
// on Sale (see prisma/schema.prisma) rather than one flat list, so a deal
// can correctly be "Approved" + "Booked" + "Funding Pending" at once.
// Every value from the original 14-status spec is preserved, just split
// across these three dimensions.

export const DEAL_STATUSES = [
  { value: "APPLICATION_RECEIVED", label: "Application Received", color: "#64748b" },
  { value: "SUBMITTED_TO_BANK", label: "Submitted to Bank", color: "#2563eb" },
  { value: "PENDING_APPROVAL", label: "Pending Approval", color: "#a16207" },
  { value: "APPROVED", label: "Approved", color: "#16a34a" },
  { value: "CONTRACT_SIGNED", label: "Contract Signed", color: "#0891b2" },
  { value: "AWAITING_STIPULATIONS", label: "Awaiting Stipulations", color: "#ea580c" },
  { value: "MISSING_DOCUMENTS", label: "Missing Documents", color: "#dc2626" },
  { value: "CANCELLED", label: "Deal Cancelled", color: "#6b7280" },
] as const;

export const FUNDING_STATUSES = [
  { value: "NOT_SUBMITTED", label: "Not Submitted", color: "#64748b" },
  { value: "SUBMITTED_FOR_FUNDING", label: "Submitted for Funding", color: "#2563eb" },
  { value: "FUNDING_PENDING", label: "Funding Pending", color: "#a16207" },
  { value: "PARTIALLY_FUNDED", label: "Partially Funded", color: "#0891b2" },
  { value: "FULLY_FUNDED", label: "Fully Funded", color: "#16a34a" },
  { value: "FUNDING_REJECTED", label: "Funding Rejected", color: "#dc2626" },
] as const;

export function dealStatusMeta(value: string) {
  return DEAL_STATUSES.find((s) => s.value === value) ?? { value, label: value, color: "#64748b" };
}

export function fundingStatusMeta(value: string) {
  return FUNDING_STATUSES.find((s) => s.value === value) ?? { value, label: value, color: "#64748b" };
}
