// Read-side queries backing the Financing Applications dashboard — see
// src/lib/actions/financingApplications.ts for how rows are created and
// matched. No scope/ownership filtering here (unlike most customer-
// adjacent queries): every submission is dealership-wide visibility by
// design, since the whole point is making sure nobody loses track of a
// customer regardless of who happens to be looking.

import { prisma } from "@/lib/prisma";

export type FinancingApplicationItem = {
  id: string;
  phone: string;
  vehicleLabel: string | null;
  status: string;
  matchNote: string | null;
  matchedCustomerId: string | null;
  matchedCustomerName: string | null;
  matchedSalespersonName: string | null;
  matchedLeadId: string | null;
  reviewedByName: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
};

export type FinancingApplicationFilters = {
  status?: string;
  q?: string; // matches phone or matched customer name
};

export async function getFinancingApplications(filters: FinancingApplicationFilters = {}) {
  const rows = await prisma.financingApplication.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.q
        ? {
            OR: [
              { phone: { contains: filters.q } },
              { matchedCustomer: { OR: [{ firstName: { contains: filters.q } }, { lastName: { contains: filters.q } }] } },
            ],
          }
        : {}),
    },
    include: {
      matchedCustomer: { select: { firstName: true, lastName: true, owner: { select: { firstName: true, lastName: true } } } },
      reviewedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const items: FinancingApplicationItem[] = rows.map((r) => ({
    id: r.id,
    phone: r.phone,
    vehicleLabel: r.vehicleLabel,
    status: r.status,
    matchNote: r.matchNote,
    matchedCustomerId: r.matchedCustomerId,
    matchedCustomerName: r.matchedCustomer ? `${r.matchedCustomer.firstName} ${r.matchedCustomer.lastName}` : null,
    matchedSalespersonName: r.matchedCustomer ? `${r.matchedCustomer.owner.firstName} ${r.matchedCustomer.owner.lastName}` : null,
    matchedLeadId: r.matchedLeadId,
    reviewedByName: r.reviewedBy ? `${r.reviewedBy.firstName} ${r.reviewedBy.lastName}` : null,
    reviewedAt: r.reviewedAt,
    createdAt: r.createdAt,
  }));

  const counts = {
    total: rows.length,
    matched: rows.filter((r) => r.status === "MATCHED").length,
    unmatched: rows.filter((r) => r.status === "UNMATCHED").length,
    needsReview: rows.filter((r) => r.status === "NEEDS_REVIEW").length,
  };

  return { items, counts };
}

/** Lightweight customer search for the manual-match tool — name or phone,
 * capped so a broad query (e.g. a common last name) doesn't dump the
 * whole customer table into a picker. */
export async function searchCustomersForMatch(q: string) {
  if (!q.trim()) return [];
  const rows = await prisma.customer.findMany({
    where: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { phone: { contains: q } }] },
    include: { owner: { select: { firstName: true, lastName: true } } },
    orderBy: { lastName: "asc" },
    take: 15,
  });
  return rows.map((c) => ({
    id: c.id,
    name: `${c.firstName} ${c.lastName}`,
    phone: c.phone,
    ownerName: `${c.owner.firstName} ${c.owner.lastName}`,
  }));
}
