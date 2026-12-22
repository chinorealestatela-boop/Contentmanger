import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { parsePermissions } from "@/lib/permissions";
import { redirect } from "next/navigation";

export type Scope = {
  userId: string;
  role: string;
  viewAll: boolean;
  canManageFinance: boolean;
};

/** Prisma `where` fragment restricting Customer-owned records to what this
 * user is allowed to see: salespeople see their own book, managers/admins
 * see the whole team (per role permissions, see src/lib/permissions.ts). */
export function customerScopeWhere(scope: Scope) {
  return scope.viewAll ? {} : { ownerId: scope.userId };
}

export function leadScopeWhere(scope: Scope) {
  return scope.viewAll ? {} : { assigneeId: scope.userId };
}

/** Finance Manager gets an entirely separate, finance-only experience
 * (sold deals, lenders, funding, payments — never unsold leads, the
 * sales pipeline, or prospect data) — see the Finance Manager redesign.
 * Call this at the very top of a sales-only page's Server Component,
 * right after requireScope() and before any data is fetched, so a
 * Finance Manager is redirected server-side before any sales-lead data
 * is ever queried or sent to the client — not just a hidden nav link. */
export function blockFinanceManagerFromSales(scope: Scope) {
  if (scope.role === "FINANCE_MANAGER") redirect("/finance-tracker");
}

/** Requires an authenticated session (redirects to auto-login otherwise) and
 * resolves the current user's visibility scope from their role. */
export async function requireScope(): Promise<Scope & { userName: string; roleId: string }> {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const role = await prisma.role.findUnique({ where: { id: session.user.roleId } });
  const perms = role ? parsePermissions(role.permissions, role.name) : null;

  return {
    userId: session.user.id,
    role: session.user.role,
    roleId: session.user.roleId,
    userName: `${session.user.firstName} ${session.user.lastName}`,
    viewAll: perms?.viewAllCustomers ?? false,
    canManageFinance: perms?.manageFinance ?? false,
  };
}

export async function listTeamUsers() {
  return prisma.user.findMany({
    where: { isActive: true },
    orderBy: { firstName: "asc" },
    select: { id: true, firstName: true, lastName: true, avatarColor: true, title: true },
  });
}
