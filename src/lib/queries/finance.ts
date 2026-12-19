// Read-side queries for the Finance & Funding Tracker. A "deal" is just a
// Sale row with its F&I fields (see prisma/schema.prisma's Sale model
// comment) — no separate Deal entity. Visibility follows the same
// ownership rule as everywhere else in the app (src/lib/queries/scope.ts):
// a salesperson sees only deals they personally sold; Finance Manager /
// Manager / Admin (viewAll) see every deal. Writes are gated separately
// by canManageFinance (src/lib/actions/finance.ts) — a salesperson can
// always READ their own deal's full finance detail, same as the rest of
// that customer's profile.

import { prisma } from "@/lib/prisma";
import type { Scope } from "@/lib/queries/scope";
import { differenceInCalendarDays } from "date-fns";

export type DealFilters = {
  q?: string; // customer name, phone, VIN, stock #, or deal #
  dealStatus?: string;
  fundingStatus?: string;
  isBooked?: "true" | "false";
  lenderId?: string;
  financeManagerId?: string;
  salespersonId?: string;
  dateFrom?: string;
  dateTo?: string;
};

function dealWhere(scope: Scope, filters: DealFilters) {
  const where: Record<string, unknown> = scope.viewAll ? {} : { salespersonId: scope.userId };

  if (filters.dealStatus) where.dealStatus = filters.dealStatus;
  if (filters.fundingStatus) where.fundingStatus = filters.fundingStatus;
  if (filters.isBooked) where.isBooked = filters.isBooked === "true";
  if (filters.lenderId) where.lenderId = filters.lenderId;
  if (filters.financeManagerId) where.financeManagerId = filters.financeManagerId;
  if (filters.salespersonId && scope.viewAll) where.salespersonId = filters.salespersonId;
  if (filters.dateFrom || filters.dateTo) {
    where.saleDate = {
      ...(filters.dateFrom ? { gte: new Date(filters.dateFrom) } : {}),
      ...(filters.dateTo ? { lte: new Date(`${filters.dateTo}T23:59:59`) } : {}),
    };
  }
  if (filters.q) {
    const q = filters.q;
    where.OR = [
      { dealNumber: { contains: q } },
      { customer: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { phone: { contains: q } }] } },
      { vehicle: { OR: [{ vin: { contains: q } }, { stockNumber: { contains: q } }] } },
    ];
  }
  return where;
}

const dealInclude = {
  customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
  vehicle: { select: { id: true, year: true, make: true, model: true, stockNumber: true, vin: true } },
  salesperson: { select: { id: true, firstName: true, lastName: true } },
  financeManager: { select: { id: true, firstName: true, lastName: true } },
  lender: { select: { id: true, name: true } },
  stipulations: { select: { id: true, outstanding: true } },
} as const;

export type DealListItem = {
  id: string;
  dealNumber: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  vehicleLabel: string;
  stockNumber: string;
  vin: string;
  saleDate: Date;
  salespersonName: string;
  financeManagerName: string | null;
  lenderName: string | null;
  dealStatus: string;
  isBooked: boolean;
  fundingStatus: string;
  outstandingStipulations: number;
  updatedAt: Date;
};

function toDealListItem(s: Awaited<ReturnType<typeof fetchDealRows>>[number]): DealListItem {
  return {
    id: s.id,
    dealNumber: s.dealNumber,
    customerId: s.customer.id,
    customerName: `${s.customer.firstName} ${s.customer.lastName}`,
    customerPhone: s.customer.phone,
    vehicleLabel: `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}`,
    stockNumber: s.vehicle.stockNumber,
    vin: s.vehicle.vin,
    saleDate: s.saleDate,
    salespersonName: `${s.salesperson.firstName} ${s.salesperson.lastName}`,
    financeManagerName: s.financeManager ? `${s.financeManager.firstName} ${s.financeManager.lastName}` : null,
    lenderName: s.lender?.name ?? null,
    dealStatus: s.dealStatus,
    isBooked: s.isBooked,
    fundingStatus: s.fundingStatus,
    outstandingStipulations: s.stipulations.filter((st) => st.outstanding).length,
    updatedAt: s.updatedAt,
  };
}

async function fetchDealRows(scope: Scope, filters: DealFilters) {
  return prisma.sale.findMany({ where: dealWhere(scope, filters), include: dealInclude, orderBy: { saleDate: "desc" } });
}

export async function getDeals(scope: Scope, filters: DealFilters = {}) {
  const rows = await fetchDealRows(scope, filters);
  return rows.map(toDealListItem);
}

export async function getDealDetail(saleId: string, scope: Scope) {
  const sale = await prisma.sale.findFirst({
    where: { id: saleId, ...(scope.viewAll ? {} : { salespersonId: scope.userId }) },
    include: {
      customer: true,
      vehicle: true,
      lead: true,
      salesperson: { select: { id: true, firstName: true, lastName: true } },
      financeManager: { select: { id: true, firstName: true, lastName: true } },
      lender: true,
      stipulations: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!sale) return null;

  const activity = await prisma.activity.findMany({
    where: { customerId: sale.customerId, metadata: { contains: saleId } },
    orderBy: { createdAt: "desc" },
    include: { actor: { select: { firstName: true, lastName: true } } },
    take: 50,
  });

  return { sale, activity };
}

export async function getLenders() {
  const lenders = await prisma.lender.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { sales: true } } } });
  return lenders.map((l) => ({ ...l, dealCount: l._count.sales }));
}

export async function getFinanceUsers() {
  return prisma.user.findMany({ where: { isActive: true }, orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true } });
}

// ── Overview metrics (Phase 8) ────────────────────────────────────────────

export type FinanceOverviewMetrics = {
  totalDeals: number;
  totalBooked: number;
  totalFunded: number;
  totalUnfunded: number;
  pendingApproval: number;
  awaitingStipulations: number;
  missingPaperwork: number;
  awaitingLenderSubmission: number;
  partiallyFunded: number;
  avgFundingTurnaroundDays: number | null;
  totalExpectedFunding: number;
  totalActualFunding: number;
  outstandingFundingBalance: number;
};

export async function getFinanceOverviewMetrics(scope: Scope, filters: DealFilters = {}): Promise<FinanceOverviewMetrics> {
  const rows = await fetchDealRows(scope, filters);

  const fundedTurnarounds = rows
    .filter((s) => s.fundedAt && s.submittedToLenderAt)
    .map((s) => differenceInCalendarDays(s.fundedAt!, s.submittedToLenderAt!));

  const expectedTotal = rows.reduce((sum, s) => sum + (s.expectedFundingAmount ?? 0), 0);
  const actualTotal = rows.reduce((sum, s) => sum + (s.actualFundedAmount ?? 0), 0);
  const outstanding = rows
    .filter((s) => s.fundingStatus !== "FULLY_FUNDED" && s.fundingStatus !== "FUNDING_REJECTED")
    .reduce((sum, s) => sum + Math.max(0, (s.expectedFundingAmount ?? s.contractAmount ?? 0) - (s.actualFundedAmount ?? 0)), 0);

  return {
    totalDeals: rows.length,
    totalBooked: rows.filter((s) => s.isBooked).length,
    totalFunded: rows.filter((s) => s.fundingStatus === "FULLY_FUNDED").length,
    totalUnfunded: rows.filter((s) => s.fundingStatus !== "FULLY_FUNDED").length,
    pendingApproval: rows.filter((s) => s.dealStatus === "PENDING_APPROVAL" || s.dealStatus === "SUBMITTED_TO_BANK").length,
    awaitingStipulations: rows.filter((s) => s.dealStatus === "AWAITING_STIPULATIONS" || s.stipulations.some((st) => st.outstanding)).length,
    missingPaperwork: rows.filter((s) => s.dealStatus === "MISSING_DOCUMENTS").length,
    awaitingLenderSubmission: rows.filter((s) => s.dealStatus === "APPLICATION_RECEIVED").length,
    partiallyFunded: rows.filter((s) => s.fundingStatus === "PARTIALLY_FUNDED").length,
    avgFundingTurnaroundDays: fundedTurnarounds.length ? Math.round((fundedTurnarounds.reduce((a, b) => a + b, 0) / fundedTurnarounds.length) * 10) / 10 : null,
    totalExpectedFunding: expectedTotal,
    totalActualFunding: actualTotal,
    outstandingFundingBalance: outstanding,
  };
}

// ── Bottleneck / "needs attention" views (Section E) ──────────────────────
// Computed entirely from timestamps already on Sale — no extra fields.
// Thresholds are fixed (not yet configurable) for this first version.

const AGING_THRESHOLD_DAYS = 3;

export type BottleneckDeal = DealListItem & { daysInStage: number };

export type FinanceBottlenecks = {
  waitingOnContract: BottleneckDeal[];
  waitingOnLenderApproval: BottleneckDeal[];
  waitingOnFunding: BottleneckDeal[];
  approvedNotBooked: BottleneckDeal[];
  bookedNotFunded: BottleneckDeal[];
};

export async function getFinanceBottlenecks(scope: Scope, filters: DealFilters = {}): Promise<FinanceBottlenecks> {
  const rows = await fetchDealRows(scope, filters);
  const now = new Date();

  const withAge = (list: typeof rows, dateField: (s: (typeof rows)[number]) => Date | null) =>
    list
      .map((s) => ({ item: toDealListItem(s), days: differenceInCalendarDays(now, dateField(s) ?? s.saleDate) }))
      .filter((x) => x.days >= AGING_THRESHOLD_DAYS)
      .sort((a, b) => b.days - a.days)
      .map((x) => ({ ...x.item, daysInStage: x.days }));

  return {
    waitingOnContract: withAge(
      rows.filter((s) => s.dealStatus === "APPROVED"),
      (s) => s.approvedByLenderAt
    ),
    waitingOnLenderApproval: withAge(
      rows.filter((s) => s.dealStatus === "SUBMITTED_TO_BANK" || s.dealStatus === "PENDING_APPROVAL"),
      (s) => s.submittedToLenderAt
    ),
    waitingOnFunding: withAge(
      rows.filter((s) => s.isBooked && ["NOT_SUBMITTED", "SUBMITTED_FOR_FUNDING", "FUNDING_PENDING"].includes(s.fundingStatus)),
      (s) => s.bookedAt
    ),
    approvedNotBooked: withAge(
      rows.filter((s) => (s.dealStatus === "APPROVED" || s.dealStatus === "CONTRACT_SIGNED") && !s.isBooked),
      (s) => s.approvedByLenderAt
    ),
    bookedNotFunded: withAge(
      rows.filter((s) => s.isBooked && s.fundingStatus !== "FULLY_FUNDED" && s.fundingStatus !== "FUNDING_REJECTED"),
      (s) => s.bookedAt
    ),
  };
}
