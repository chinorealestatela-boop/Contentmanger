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
import { customerScopeWhere, type Scope } from "@/lib/queries/scope";
import { differenceInCalendarDays, startOfMonth, endOfMonth } from "date-fns";
import { computeRemainingBalance } from "@/lib/payments/status";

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

  // Payment Tracker section (Phase 4) — reuses the existing Pick/First
  // Payment data already tracked per customer (src/lib/actions/payments.ts),
  // not a parallel payment system. Shown read-only here; actually marking
  // something paid/edited still happens from /payments or the customer
  // profile, which already have that tooling.
  const [activity, plans, firstPayments] = await Promise.all([
    prisma.activity.findMany({
      where: { customerId: sale.customerId, metadata: { contains: saleId } },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { firstName: true, lastName: true } } },
      take: 50,
    }),
    prisma.paymentPlan.findMany({
      where: { customerId: sale.customerId },
      include: { payments: { orderBy: { dueDate: "asc" } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payment.findMany({
      where: { customerId: sale.customerId, paymentType: "FIRST" },
      orderBy: { dueDate: "desc" },
    }),
  ]);

  return { sale, activity, plans, firstPayments };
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

// ── Funding Tracker (Phase 6) ────────────────────────────────────────────
// Every field the spec asked for, specific to funding math — distinct
// from DealListItem (the generic Sold Deals row) because this view needs
// the actual dollar amounts, not just status pills.

export type FundingTrackerRow = {
  id: string;
  customerId: string;
  customerName: string;
  vehicleLabel: string;
  lenderName: string | null;
  contractSignedAt: Date | null;
  contractAmount: number | null;
  expectedFundingAmount: number | null;
  actualFundedAmount: number | null;
  remainingAmount: number | null;
  fundingStatus: string;
  outstandingStipulations: number;
  daysSinceBooked: number | null;
};

export async function getFundingTrackerDeals(scope: Scope, filters: DealFilters = {}): Promise<FundingTrackerRow[]> {
  const rows = await prisma.sale.findMany({
    where: { ...dealWhere(scope, filters), fundingStatus: { notIn: ["FULLY_FUNDED", "FUNDING_REJECTED"] } },
    include: {
      customer: { select: { id: true, firstName: true, lastName: true } },
      vehicle: { select: { year: true, make: true, model: true } },
      lender: { select: { name: true } },
      stipulations: { select: { outstanding: true } },
    },
    orderBy: { bookedAt: "asc" },
  });
  const now = new Date();
  return rows.map((s) => {
    const expected = s.expectedFundingAmount ?? s.contractAmount;
    return {
      id: s.id,
      customerId: s.customer.id,
      customerName: `${s.customer.firstName} ${s.customer.lastName}`,
      vehicleLabel: `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}`,
      lenderName: s.lender?.name ?? null,
      contractSignedAt: s.contractSignedAt,
      contractAmount: s.contractAmount,
      expectedFundingAmount: s.expectedFundingAmount,
      actualFundedAmount: s.actualFundedAmount,
      remainingAmount: expected != null ? Math.max(0, expected - (s.actualFundedAmount ?? 0)) : null,
      fundingStatus: s.fundingStatus,
      outstandingStipulations: s.stipulations.filter((st) => st.outstanding).length,
      daysSinceBooked: s.bookedAt ? differenceInCalendarDays(now, s.bookedAt) : null,
    };
  });
}

// ── Pending Approvals (Phase 6 / deal-status pipeline) ───────────────────

export type PendingApprovalRow = {
  id: string;
  customerId: string;
  customerName: string;
  vehicleLabel: string;
  lenderName: string | null;
  submittedToLenderAt: Date | null;
  daysSinceSubmitted: number | null;
  outstandingStipulations: number;
  nextAction: string;
};

export async function getPendingApprovalDeals(scope: Scope, filters: DealFilters = {}): Promise<PendingApprovalRow[]> {
  const rows = await prisma.sale.findMany({
    where: { ...dealWhere(scope, filters), dealStatus: { in: ["SUBMITTED_TO_BANK", "PENDING_APPROVAL"] } },
    include: {
      customer: { select: { id: true, firstName: true, lastName: true } },
      vehicle: { select: { year: true, make: true, model: true } },
      lender: { select: { name: true } },
      stipulations: { select: { outstanding: true } },
    },
    orderBy: { submittedToLenderAt: "asc" },
  });
  const now = new Date();
  return rows.map((s) => {
    const outstandingStipulations = s.stipulations.filter((st) => st.outstanding).length;
    return {
      id: s.id,
      customerId: s.customer.id,
      customerName: `${s.customer.firstName} ${s.customer.lastName}`,
      vehicleLabel: `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}`,
      lenderName: s.lender?.name ?? null,
      submittedToLenderAt: s.submittedToLenderAt,
      daysSinceSubmitted: s.submittedToLenderAt ? differenceInCalendarDays(now, s.submittedToLenderAt) : null,
      outstandingStipulations,
      nextAction: !s.lenderId
        ? "Assign a lender"
        : !s.submittedToLenderAt
          ? "Submit application to lender"
          : outstandingStipulations > 0
            ? `Clear ${outstandingStipulations} outstanding stipulation${outstandingStipulations === 1 ? "" : "s"}`
            : "Follow up with lender for a decision",
    };
  });
}

// ── Missing Documents (Phase 3D) ─────────────────────────────────────────
// Flattened one-row-per-outstanding-document view across every deal, not
// just a per-deal checklist — this is the "centralized document
// checklist" the spec asked for.

export type MissingDocumentRow = {
  stipulationId: string;
  saleId: string;
  customerId: string;
  customerName: string;
  vehicleLabel: string;
  documentName: string;
  requestedAt: Date | null;
  daysOutstanding: number | null;
  lenderRejected: boolean;
};

export async function getMissingDocuments(scope: Scope): Promise<MissingDocumentRow[]> {
  const stipulations = await prisma.stipulation.findMany({
    where: { outstanding: true, sale: dealWhere(scope, {}) },
    include: { sale: { include: { customer: { select: { id: true, firstName: true, lastName: true } }, vehicle: { select: { year: true, make: true, model: true } } } } },
    orderBy: { requestedAt: "asc" },
  });
  const now = new Date();
  return stipulations.map((st) => ({
    stipulationId: st.id,
    saleId: st.saleId,
    customerId: st.sale.customer.id,
    customerName: `${st.sale.customer.firstName} ${st.sale.customer.lastName}`,
    vehicleLabel: `${st.sale.vehicle.year} ${st.sale.vehicle.make} ${st.sale.vehicle.model}`,
    documentName: st.name,
    requestedAt: st.requestedAt,
    daysOutstanding: st.requestedAt ? differenceInCalendarDays(now, st.requestedAt) : null,
    lenderRejected: st.lenderAccepted === false,
  }));
}

// ── Finance Overview homepage metrics ───────────────────────────────────
// Two different kinds of number on purpose: "this month" figures are FLOW
// (bounded by when something happened — a deal sold last month that's
// still unfunded shouldn't disappear from an unbounded backlog count just
// because the calendar page turned), while the rest are the CURRENT
// backlog/stock, with no date window — a deal sold two months ago and
// still not funded needs to keep showing up every day until it is.

export type FinanceHomeMetrics = {
  dealsSoldThisMonth: number;
  fundedAmountThisMonth: number;
  financeGrossThisMonth: number | null; // null = no deal has financeGross set at all (not tracked), not $0
  awaitingFunding: number;
  totalFunded: number;
  pendingLenderApproval: number;
  missingDocuments: number;
  awaitingSignatures: number;
  outstandingDownPaymentDeals: number; // PaymentPlan.amountPaidUpfront short of totalRequired — the signing-time shortfall
  outstandingPickPaymentDeals: number; // at least one unpaid PICK installment
  outstandingFirstPaymentDeals: number; // at least one unpaid FIRST (bank) payment
  totalOutstandingBalance: number;
};

export async function getFinanceHomeMetrics(scope: Scope): Promise<FinanceHomeMetrics> {
  const saleWhere = scope.viewAll ? {} : { salespersonId: scope.userId };
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const [dealsSoldThisMonth, fundedThisMonth, allDeals, plans, pickPayments, firstPayments] = await Promise.all([
    prisma.sale.count({ where: { ...saleWhere, saleDate: { gte: monthStart, lte: monthEnd } } }),
    prisma.sale.findMany({ where: { ...saleWhere, fundedAt: { gte: monthStart, lte: monthEnd } }, select: { actualFundedAmount: true, financeGross: true } }),
    prisma.sale.findMany({
      where: saleWhere,
      select: { dealStatus: true, fundingStatus: true, financeGross: true, stipulations: { select: { outstanding: true } } },
    }),
    prisma.paymentPlan.findMany({
      where: { customer: customerScopeWhere(scope) },
      select: { totalRequired: true, amountPaidUpfront: true, payments: { select: { status: true, amount: true, amountPaid: true } } },
    }),
    prisma.payment.findMany({
      where: { customer: customerScopeWhere(scope), paymentType: "PICK", status: { in: ["PENDING", "LATE", "PARTIALLY_PAID"] } },
      select: { customerId: true, amount: true, amountPaid: true },
    }),
    prisma.payment.findMany({
      where: { customer: customerScopeWhere(scope), paymentType: "FIRST", status: { in: ["PENDING", "LATE", "PARTIALLY_PAID"] } },
      select: { customerId: true, amount: true, amountPaid: true },
    }),
  ]);

  const grossThisMonthDeals = fundedThisMonth.filter((d) => d.financeGross != null);

  const outstandingDownPaymentDeals = plans.filter((p) => p.amountPaidUpfront < p.totalRequired).length;
  const planRemainingTotal = plans.reduce((sum, p) => sum + computeRemainingBalance(p), 0);
  const firstRemainingTotal = firstPayments.reduce((sum, p) => sum + Math.max(0, p.amount - p.amountPaid), 0);

  return {
    dealsSoldThisMonth,
    fundedAmountThisMonth: fundedThisMonth.reduce((sum, d) => sum + (d.actualFundedAmount ?? 0), 0),
    financeGrossThisMonth: grossThisMonthDeals.length > 0 ? grossThisMonthDeals.reduce((sum, d) => sum + (d.financeGross ?? 0), 0) : null,
    awaitingFunding: allDeals.filter((d) => d.fundingStatus !== "FULLY_FUNDED" && d.fundingStatus !== "FUNDING_REJECTED").length,
    totalFunded: allDeals.filter((d) => d.fundingStatus === "FULLY_FUNDED").length,
    pendingLenderApproval: allDeals.filter((d) => d.dealStatus === "SUBMITTED_TO_BANK" || d.dealStatus === "PENDING_APPROVAL").length,
    missingDocuments: allDeals.filter((d) => d.dealStatus === "MISSING_DOCUMENTS" || d.stipulations.some((s) => s.outstanding)).length,
    awaitingSignatures: allDeals.filter((d) => d.dealStatus === "APPROVED").length,
    outstandingDownPaymentDeals,
    outstandingPickPaymentDeals: new Set(pickPayments.map((p) => p.customerId)).size,
    outstandingFirstPaymentDeals: new Set(firstPayments.map((p) => p.customerId)).size,
    totalOutstandingBalance: planRemainingTotal + firstRemainingTotal,
  };
}

// ── Alert Center (Phase 7) ────────────────────────────────────────────
// Prioritized exactly in the order the spec lists: unfunded, missing
// docs, pending stipulations, overdue payments, upcoming deadlines,
// awaiting signatures, stale deals. Payment-based alerts reuse the
// existing Payment model (src/lib/actions/payments.ts) — not a second
// payment-tracking system.

export type FinanceAlertItem = { id: string; label: string; detail: string; href: string };
export type FinanceAlerts = {
  unfunded: FinanceAlertItem[];
  missingDocuments: FinanceAlertItem[];
  pendingStipulations: FinanceAlertItem[];
  overduePayments: FinanceAlertItem[];
  upcomingPaymentDeadlines: FinanceAlertItem[];
  awaitingSignatures: FinanceAlertItem[];
  staleDeals: FinanceAlertItem[];
};

const STALE_DEAL_THRESHOLD_DAYS = 7;
const UPCOMING_PAYMENT_WINDOW_DAYS = 3;

export async function getFinanceAlerts(scope: Scope): Promise<FinanceAlerts> {
  const saleWhere = scope.viewAll ? {} : { salespersonId: scope.userId };
  const now = new Date();

  const [deals, overduePayments, upcomingPayments] = await Promise.all([
    prisma.sale.findMany({
      where: saleWhere,
      include: { customer: { select: { id: true, firstName: true, lastName: true } }, stipulations: true },
      orderBy: { updatedAt: "asc" },
    }),
    prisma.payment.findMany({
      where: { customer: customerScopeWhere(scope), status: "LATE" },
      include: { customer: { select: { firstName: true, lastName: true } } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.payment.findMany({
      where: {
        customer: customerScopeWhere(scope),
        status: "PENDING",
        dueDate: { gte: now, lte: new Date(now.getTime() + UPCOMING_PAYMENT_WINDOW_DAYS * 86400000) },
      },
      include: { customer: { select: { firstName: true, lastName: true } } },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  const dealItem = (s: (typeof deals)[number], detail: string): FinanceAlertItem => ({
    id: s.id,
    label: `${s.customer.firstName} ${s.customer.lastName}`,
    detail,
    href: `/finance-tracker/${s.id}`,
  });

  // /customers/[id] is blocked for Finance Manager (see
  // blockFinanceManagerFromSales) — route a payment-based alert to that
  // customer's deal file instead, which is their equivalent page. Falls
  // back to the customer profile only when no deal/Sale was found for
  // them (shouldn't normally happen, since a tracked payment implies a
  // sold deal), so the link is never completely broken.
  const dealHrefByCustomer = new Map(deals.map((s) => [s.customer.id, `/finance-tracker/${s.id}`]));
  const customerHref = (customerId: string) => dealHrefByCustomer.get(customerId) ?? `/customers/${customerId}`;

  return {
    unfunded: deals
      .filter((s) => s.fundingStatus !== "FULLY_FUNDED" && s.fundingStatus !== "FUNDING_REJECTED")
      .map((s) => dealItem(s, s.isBooked ? "Booked, not yet funded" : "Not yet booked or funded")),
    missingDocuments: deals
      .filter((s) => s.stipulations.some((st) => st.outstanding))
      .map((s) => dealItem(s, `${s.stipulations.filter((st) => st.outstanding).length} document(s) outstanding`)),
    pendingStipulations: deals
      .filter((s) => s.stipulations.some((st) => st.outstanding && st.submittedToLenderAt && st.lenderAccepted === null))
      .map((s) => dealItem(s, "Waiting on lender decision on a submitted document")),
    overduePayments: overduePayments.map((p) => ({
      id: p.id,
      label: `${p.customer.firstName} ${p.customer.lastName}`,
      detail: `${p.paymentType === "FIRST" ? "First" : "Pick"} payment of $${p.amount.toLocaleString()} overdue`,
      href: customerHref(p.customerId),
    })),
    upcomingPaymentDeadlines: upcomingPayments.map((p) => ({
      id: p.id,
      label: `${p.customer.firstName} ${p.customer.lastName}`,
      detail: `${p.paymentType === "FIRST" ? "First" : "Pick"} payment of $${p.amount.toLocaleString()} due ${p.dueDate.toLocaleDateString()}`,
      href: customerHref(p.customerId),
    })),
    awaitingSignatures: deals.filter((s) => s.dealStatus === "APPROVED").map((s) => dealItem(s, "Approved by lender, contract not yet signed")),
    staleDeals: deals
      .filter((s) => s.dealStatus !== "CANCELLED" && s.fundingStatus !== "FULLY_FUNDED" && differenceInCalendarDays(now, s.updatedAt) >= STALE_DEAL_THRESHOLD_DAYS)
      .map((s) => dealItem(s, `No update in ${differenceInCalendarDays(now, s.updatedAt)} days`)),
  };
}

// ── Finance Reports (Phase 8) ─────────────────────────────────────────
// "Cohort" metrics (deals sold within the chosen date range) vs. the
// monthly funding trend, which always looks back 6 full months regardless
// of the date filter — a trend line needs multiple months to mean
// anything, so it isn't bounded by whatever single range is selected.

export type FinanceReportData = {
  totalDeals: number;
  totalFunded: number;
  totalUnfunded: number;
  fundingPercentage: number;
  avgDaysToFunding: number | null;
  totalOutstandingPayments: number;
  paymentCollectionRate: number | null;
  dealsByLender: { name: string; count: number }[];
  dealsBySalesperson: { name: string; count: number }[];
  missingDocumentDeals: number;
  longestWaitingOnFunding: { customerName: string; vehicleLabel: string; days: number }[];
  monthlyFundingTrend: { month: string; count: number; amount: number }[];
  rows: ReportDealRow[]; // every deal in the cohort, for CSV export
};

export type ReportDealRow = {
  customerName: string;
  vehicleLabel: string;
  salespersonName: string;
  lenderName: string | null;
  saleDate: Date;
  dealStatus: string;
  fundingStatus: string;
  contractAmount: number | null;
  actualFundedAmount: number | null;
  fundedAt: Date | null;
  outstandingStipulations: number;
};

export async function getFinanceReportData(scope: Scope, from: Date, to: Date): Promise<FinanceReportData> {
  const saleWhere = scope.viewAll ? {} : { salespersonId: scope.userId };
  const cohortWhere = { ...saleWhere, saleDate: { gte: from, lte: to } };

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);

  const [cohort, trendDeals, pickPayments, firstPayments] = await Promise.all([
    prisma.sale.findMany({
      where: cohortWhere,
      include: {
        customer: { select: { firstName: true, lastName: true } },
        vehicle: { select: { year: true, make: true, model: true } },
        salesperson: { select: { firstName: true, lastName: true } },
        lender: { select: { name: true } },
        stipulations: { select: { outstanding: true } },
      },
      orderBy: { saleDate: "desc" },
    }),
    prisma.sale.findMany({
      where: { ...saleWhere, fundingStatus: "FULLY_FUNDED", fundedAt: { gte: sixMonthsAgo } },
      select: { fundedAt: true, actualFundedAmount: true },
    }),
    prisma.payment.findMany({
      where: { customer: customerScopeWhere(scope), paymentType: "PICK" },
      select: { status: true, amount: true, amountPaid: true },
    }),
    prisma.payment.findMany({
      where: { customer: customerScopeWhere(scope), paymentType: "FIRST" },
      select: { status: true, amount: true, amountPaid: true },
    }),
  ]);

  const now = new Date();
  const funded = cohort.filter((s) => s.fundingStatus === "FULLY_FUNDED");
  const turnarounds = funded.filter((s) => s.fundedAt && s.submittedToLenderAt).map((s) => differenceInCalendarDays(s.fundedAt!, s.submittedToLenderAt!));

  const byLender = new Map<string, number>();
  const bySalesperson = new Map<string, number>();
  for (const s of cohort) {
    const lenderName = s.lender?.name ?? "Lender Not Assigned";
    byLender.set(lenderName, (byLender.get(lenderName) ?? 0) + 1);
    const spName = `${s.salesperson.firstName} ${s.salesperson.lastName}`;
    bySalesperson.set(spName, (bySalesperson.get(spName) ?? 0) + 1);
  }

  const allPayments = [...pickPayments, ...firstPayments];
  const collected = allPayments.reduce((sum, p) => sum + p.amountPaid, 0);
  const outstanding = allPayments
    .filter((p) => p.status === "PENDING" || p.status === "LATE" || p.status === "PARTIALLY_PAID")
    .reduce((sum, p) => sum + Math.max(0, p.amount - p.amountPaid), 0);

  const trendByMonth = new Map<string, { count: number; amount: number }>();
  for (let i = 0; i < 6; i++) {
    const d = new Date(sixMonthsAgo);
    d.setMonth(d.getMonth() + i);
    trendByMonth.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, { count: 0, amount: 0 });
  }
  for (const s of trendDeals) {
    if (!s.fundedAt) continue;
    const key = `${s.fundedAt.getFullYear()}-${String(s.fundedAt.getMonth() + 1).padStart(2, "0")}`;
    const bucket = trendByMonth.get(key);
    if (bucket) {
      bucket.count += 1;
      bucket.amount += s.actualFundedAmount ?? 0;
    }
  }

  const longestWaiting = cohort
    .filter((s) => s.isBooked && s.fundingStatus !== "FULLY_FUNDED" && s.fundingStatus !== "FUNDING_REJECTED" && s.bookedAt)
    .map((s) => ({
      customerName: `${s.customer.firstName} ${s.customer.lastName}`,
      vehicleLabel: `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}`,
      days: differenceInCalendarDays(now, s.bookedAt!),
    }))
    .sort((a, b) => b.days - a.days)
    .slice(0, 10);

  return {
    totalDeals: cohort.length,
    totalFunded: funded.length,
    totalUnfunded: cohort.length - funded.length,
    fundingPercentage: cohort.length > 0 ? Math.round((funded.length / cohort.length) * 1000) / 10 : 0,
    avgDaysToFunding: turnarounds.length ? Math.round((turnarounds.reduce((a, b) => a + b, 0) / turnarounds.length) * 10) / 10 : null,
    totalOutstandingPayments: outstanding,
    paymentCollectionRate: collected + outstanding > 0 ? Math.round((collected / (collected + outstanding)) * 1000) / 10 : null,
    dealsByLender: [...byLender.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    dealsBySalesperson: [...bySalesperson.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    missingDocumentDeals: cohort.filter((s) => s.stipulations.some((st) => st.outstanding)).length,
    longestWaitingOnFunding: longestWaiting,
    monthlyFundingTrend: [...trendByMonth.entries()].map(([month, v]) => ({ month, ...v })),
    rows: cohort.map((s) => ({
      customerName: `${s.customer.firstName} ${s.customer.lastName}`,
      vehicleLabel: `${s.vehicle.year} ${s.vehicle.make} ${s.vehicle.model}`,
      salespersonName: `${s.salesperson.firstName} ${s.salesperson.lastName}`,
      lenderName: s.lender?.name ?? null,
      saleDate: s.saleDate,
      dealStatus: s.dealStatus,
      fundingStatus: s.fundingStatus,
      contractAmount: s.contractAmount,
      actualFundedAmount: s.actualFundedAmount,
      fundedAt: s.fundedAt,
      outstandingStipulations: s.stipulations.filter((st) => st.outstanding).length,
    })),
  };
}

/** Resolves the named date-range presets (today/week/month/last month) or
 * a custom from/to pair into actual Date bounds — shared by the Finance
 * Reports page and its CSV export route so they always agree on what
 * "this range" means. */
export function resolveReportRange(range: string | undefined, customFrom?: string, customTo?: string): { from: Date; to: Date; label: string } {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  if (range === "custom" && customFrom && customTo) {
    return { from: startOfDay(new Date(customFrom)), to: endOfDay(new Date(customTo)), label: `${customFrom} – ${customTo}` };
  }
  if (range === "today") return { from: startOfDay(now), to: endOfDay(now), label: "Today" };
  if (range === "week") {
    const from = new Date(now);
    from.setDate(from.getDate() - from.getDay());
    return { from: startOfDay(from), to: endOfDay(now), label: "This Week" };
  }
  if (range === "last-month") {
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const to = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: startOfDay(from), to: endOfDay(to), label: "Last Month" };
  }
  // default: "month"
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: startOfDay(from), to: endOfDay(now), label: "This Month" };
}
