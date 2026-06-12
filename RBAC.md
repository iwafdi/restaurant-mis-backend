# RBAC & Branch Model

## Roles

| Role                   | Scope        | Notes |
|------------------------|--------------|-------|
| `ADMIN`                | chain-wide   | Full access; manages users, branches, menu, system. `branchId = null`. |
| `HEADQUARTERS_MANAGER` | chain-wide   | Strategic views across all branches; manages branches, chain menu, creates staff. `branchId = null`. Cannot process payments. |
| `BRANCH_MANAGER`       | one branch   | Manages own branch's orders, tables, staff reports. `branchId` set. |
| `WAITER`               | one branch   | Creates dine-in orders, updates service status. `branchId` set. |
| `CASHIER`              | one branch   | Processes payments for own branch only. `branchId` set. |
| `KITCHEN`              | one branch   | Updates kitchen/item preparation status. `branchId` set. |
| `CUSTOMER`             | self         | Own orders + profile; picks a branch at checkout. `branchId = null`. |

**Branch staff** = `BRANCH_MANAGER`, `WAITER`, `CASHIER`, `KITCHEN` — always limited to their own branch.
**Chain-level** = `ADMIN`, `HEADQUARTERS_MANAGER` — see all branches (optionally filter with `?branchId=`).

## JWT

The token payload is `{ id, role, branchId }` (`branchId` is `null` for admin/HQ/customer). `src/middleware/auth.js` verifies it and attaches `req.user = { id, role, branchId }`.

## How isolation is enforced

1. **Route layer** (`src/middleware/roles.js`): `requireRole(...roles)` returns `403` if the role is not allowed.
2. **Service/controller layer** (`src/lib/branchScope.js`):
   - `branchWhere(req)` — Prisma `where` fragment. Branch staff → `{ branchId: req.user.branchId }`; chain-level → `{}` (all) or `{ branchId: req.query.branchId }`. Used to scope list queries (orders, tables, payments, reports).
   - `assertSameBranch(req, entityBranchId)` — throws `403` when branch staff touch a record outside their branch. Used on single-record reads/updates/deletes (orders, tables, payments).
   - Express 5 auto-forwards thrown errors to the central handler, which maps `err.status` → HTTP code.

A branch manager from one branch can never read or mutate another branch's data — cross-branch access returns `403`.

## Endpoint groups

- `/api/auth` — public login/register, `me`.
- `/api/users` — `ADMIN` only (user CRUD; supports `branchId`).
- `/api/branches` — `ADMIN` + `HEADQUARTERS_MANAGER` (branch CRUD).
- `/api/headquarters` — `ADMIN` + `HEADQUARTERS_MANAGER` (chain dashboard, performance/sales reports, staff creation).
- `/api/public/branches` — public branch list (id/name/city) for order placement.
- `/api/menu`, `/api/categories` — public read; editing limited to `ADMIN` + `HEADQUARTERS_MANAGER` (chain-wide menu, brand consistency).
- `/api/orders`, `/api/tables`, `/api/payments`, `/api/reports` — branch-scoped: `ADMIN` sees all, branch staff see only their branch.

## Menu note

Menu items and categories are **chain-wide** (no `branchId`). Editing is restricted to `ADMIN` + `HEADQUARTERS_MANAGER` (a deliberate deviation from a per-branch model, to keep the brand consistent). `BRANCH_MANAGER` has read-only menu access via the public GET routes.
