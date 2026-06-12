// Branch-scoping helpers.
//
// Branch staff (BRANCH_MANAGER, WAITER, CASHIER, KITCHEN) are limited to their
// own branch. ADMIN and HEADQUARTERS_MANAGER see all branches, optionally
// filtered by a ?branchId= query param.

const BRANCH_STAFF = ["BRANCH_MANAGER", "WAITER", "CASHIER", "KITCHEN"];

export function isBranchStaff(role) {
  return BRANCH_STAFF.includes(role);
}

// Prisma `where` fragment that scopes a branch-owning model to the caller.
export function branchWhere(req) {
  if (isBranchStaff(req.user.role)) {
    return { branchId: req.user.branchId };
  }
  if (req.query.branchId) {
    return { branchId: req.query.branchId };
  }
  return {};
}

// Throws 403 (handled by the central error handler) when branch staff try to
// touch a record outside their own branch.
export function assertSameBranch(req, entityBranchId) {
  if (isBranchStaff(req.user.role) && entityBranchId !== req.user.branchId) {
    throw Object.assign(new Error("Forbidden: cross-branch access"), {
      status: 403,
    });
  }
}
