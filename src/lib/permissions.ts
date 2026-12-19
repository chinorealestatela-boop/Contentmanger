// Role-based permission architecture. Roles are stored in the database
// (see `Role` model) so new roles can be added later without a schema
// change — each role just needs a JSON permissions blob shaped like this.

export type Permissions = {
  viewAllCustomers: boolean; // manager/admin see the whole team's book, not just their own
  manageTeam: boolean; // assign leads, view team performance
  manageUsers: boolean; // create/deactivate users, change roles
  manageSettings: boolean; // pipeline stages, lead sources, lost reasons, automations, sequences
  manageInventory: boolean;
  viewReports: "own" | "team" | "all";
  // Write access to the Finance & Funding Tracker (assign lenders, change
  // deal/booking/funding status, manage stipulations). Read access to a
  // deal's own finance numbers is separate — a salesperson can always see
  // the finance details of a deal they're the salesperson on, same as the
  // rest of that customer's profile; this flag only gates writes and
  // gates read access to OTHER people's deals (via viewAllCustomers).
  manageFinance: boolean;
};

export const DEFAULT_PERMISSIONS: Record<string, Permissions> = {
  SALESPERSON: {
    viewAllCustomers: false,
    manageTeam: false,
    manageUsers: false,
    manageSettings: false,
    manageInventory: true,
    viewReports: "own",
    manageFinance: false,
  },
  FINANCE_MANAGER: {
    viewAllCustomers: true,
    manageTeam: false,
    manageUsers: false,
    manageSettings: false,
    manageInventory: false,
    viewReports: "all",
    manageFinance: true,
  },
  MANAGER: {
    viewAllCustomers: true,
    manageTeam: true,
    manageUsers: false,
    manageSettings: true,
    manageInventory: true,
    viewReports: "team",
    manageFinance: true,
  },
  ADMIN: {
    viewAllCustomers: true,
    manageTeam: true,
    manageUsers: true,
    manageSettings: true,
    manageInventory: true,
    viewReports: "all",
    manageFinance: true,
  },
};

/** Tolerates a permissions blob saved before a field existed (e.g. every
 * MANAGER/ADMIN row created before manageFinance was added) — missing keys
 * fall back to that role's own default rather than a blanket false, so an
 * existing Manager/Admin doesn't silently lose Finance Tracker access
 * until someone happens to re-save their role from the settings form.
 * Pass the role's name whenever it's known; omitting it falls back to the
 * Salesperson defaults (the least-privileged choice) for an unrecognized
 * or missing role. */
export function parsePermissions(json: string, roleName?: string): Permissions {
  const fallback = (roleName && DEFAULT_PERMISSIONS[roleName]) || DEFAULT_PERMISSIONS.SALESPERSON;
  try {
    const parsed = JSON.parse(json) as Partial<Permissions>;
    return {
      viewAllCustomers: parsed.viewAllCustomers ?? fallback.viewAllCustomers,
      manageTeam: parsed.manageTeam ?? fallback.manageTeam,
      manageUsers: parsed.manageUsers ?? fallback.manageUsers,
      manageSettings: parsed.manageSettings ?? fallback.manageSettings,
      manageInventory: parsed.manageInventory ?? fallback.manageInventory,
      viewReports: parsed.viewReports ?? fallback.viewReports,
      manageFinance: parsed.manageFinance ?? fallback.manageFinance,
    };
  } catch {
    return fallback;
  }
}
