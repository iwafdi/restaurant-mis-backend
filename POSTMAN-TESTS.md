# Testing the API with Postman

A step-by-step guide to exercising the Steakz / restaurant-mis backend in Postman — including the role-based access (RBAC) and branch-isolation checks that make good assignment screenshots.

---

## 1. Before you start

1. **Start PostgreSQL** and make sure `.env` has a valid `DATABASE_URL`.
2. **Seed the database** (creates branches, users, menu, demo orders):
   ```bash
   cd restaurant-mis-backend
   npm run seed
   ```
3. **Start the API:**
   ```bash
   npm run dev
   ```
   It listens on `http://localhost:4000`. Health check: open `GET http://localhost:4000/` → `{"status":"ok",...}`.

**Base URL for every API call:** `http://localhost:4000/api`

**Seeded logins** (password shown after the `/`):

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@restaurant.es` | `Admin@1234` |
| Headquarters Manager | `hq@restaurant.es` | `Hq@1234` |
| Branch Manager (Manchester) | `manager.manchester@restaurant.es` | `Manager@1234` |
| Branch Manager (London) | `manager.london@restaurant.es` | `Manager@1234` |
| Waiter (Manchester) | `waiter.manchester@restaurant.es` | `Waiter@1234` |
| Cashier (Manchester) | `cashier.manchester@restaurant.es` | `Cashier@1234` |
| Kitchen (Manchester) | `kitchen.manchester@restaurant.es` | `Kitchen@1234` |
| Customer | `customer@restaurant.es` | `Customer@1234` |

> London also has its own waiter/cashier/kitchen — same pattern with `.london@`.

---

## 2. Create a Postman Environment

Environments let you reuse a base URL and store the JWT so you don't paste it on every request.

1. In Postman, click **Environments → +** and name it `Steakz Local`.
2. Add these variables (leave **Current value** blank where noted):

   | Variable | Initial value |
   |----------|---------------|
   | `baseUrl` | `http://localhost:4000/api` |
   | `token` | *(blank — filled by the login test script)* |
   | `adminToken` | *(blank)* |
   | `hqToken` | *(blank)* |
   | `manToken` | *(blank — Manchester manager)* |
   | `lonToken` | *(blank — London manager)* |

3. **Select** the `Steakz Local` environment (top-right dropdown) so `{{baseUrl}}` resolves.

---

## 3. Log in and capture the JWT automatically

You only have to write this once.

**Request:** `POST {{baseUrl}}/auth/login`
**Body → raw → JSON:**
```json
{ "email": "admin@restaurant.es", "password": "Admin@1234" }
```

**Tests tab** (Postman runs this after the response — it saves the token into the environment):
```javascript
pm.test("login ok", () => pm.response.to.have.status(200));
const data = pm.response.json();
pm.environment.set("token", data.token);
console.log("Saved token for", data.user.role, "branchId:", data.user.branchId);
```

Send it → the `token` variable is now populated. Every protected request below uses `{{token}}`.

> **Tip — test branch isolation:** duplicate this request for each role and save into a different variable (`pm.environment.set("manToken", ...)` for the Manchester manager, `"lonToken"` for London, etc.). Then you can fire the same endpoint with different tokens to prove each branch only sees its own data.

---

## 4. Send authenticated requests

For every protected endpoint, set the auth header:

- **Authorization tab → Type: Bearer Token → Token:** `{{token}}`

*(or, on the Headers tab, add `Authorization: Bearer {{token}}`.)*

All responses follow a simple shape: a JSON object/array on success, or `{ "error": "..." }` on failure, with the HTTP status code carrying the meaning (see §7).

---

## 5. Endpoint reference

`A`=Admin, `HQ`=Headquarters Manager, `BM`=Branch Manager, `W`=Waiter, `C`=Cashier, `K`=Kitchen, `Cu`=Customer, `Pub`=no token needed. Branch-scoped endpoints automatically filter to the caller's branch (Admin/HQ see all).

### Auth — `/auth`
| Method | Path | Who | Body |
|--------|------|-----|------|
| POST | `/auth/register` | Pub | `{ name, email, password, phone? }` → creates a CUSTOMER |
| POST | `/auth/login` | Pub | `{ email, password }` → `{ token, user }` |
| GET | `/auth/me` | any logged-in | — |

### Public
| Method | Path | Who |
|--------|------|-----|
| GET | `/public/branches` | Pub | branch list (`id, name, city`) for the checkout selector |

### Users — `/users` (Admin only)
| Method | Path | Body |
|--------|------|------|
| GET | `/users` | — |
| POST | `/users` | `{ name, email, password, role, branchId? }` |
| GET | `/users/:id` | — |
| PUT | `/users/:id` | `{ name?, email?, role?, password?, branchId? }` |
| DELETE | `/users/:id` | — |

### Branches — `/branches` (Admin, HQ)
| Method | Path | Body |
|--------|------|------|
| GET | `/branches` | — (includes per-branch counts) |
| POST | `/branches` | `{ name, city, address?, phone? }` |
| GET | `/branches/:id` | — |
| PATCH | `/branches/:id` | `{ name?, city?, address?, phone? }` |
| DELETE | `/branches/:id` | — (409 if branch still has users/tables/orders) |

### Headquarters — `/headquarters` (Admin, HQ)
| Method | Path | Notes |
|--------|------|-------|
| GET | `/headquarters/dashboard` | chain KPIs + per-branch breakdown |
| GET | `/headquarters/reports/performance` | branches sorted by revenue |
| GET | `/headquarters/reports/sales?from=&to=&branchId=` | sales split by branch/day |
| POST | `/headquarters/staff` | `{ name, email, password, role, branchId }` — staff role in any branch |

### Menu & Categories
| Method | Path | Who | Body |
|--------|------|-----|------|
| GET | `/menu` , `/menu/:id` | Pub | — |
| POST/PUT/DELETE | `/menu` , `/menu/:id` | A, HQ | `{ name, price, categoryId, description?, available? }` |
| GET | `/categories` | Pub | — |
| POST/PUT/DELETE | `/categories` , `/categories/:id` | A, HQ | `{ name, description? }` |

### Tables — `/tables` (branch-scoped)
| Method | Path | Who | Body |
|--------|------|-----|------|
| GET | `/tables` | A, BM, W | — |
| POST | `/tables` | A, BM | `{ number, capacity, branchId? }` (BM uses own branch) |
| PUT | `/tables/:id` | A, BM, W | `{ status? , capacity? , number? }` |
| DELETE | `/tables/:id` | A, BM | — |

### Orders — `/orders` (branch-scoped)
| Method | Path | Who | Body |
|--------|------|-----|------|
| GET | `/orders` | A, HQ, BM, C, K, W | — |
| GET | `/orders/my` | Cu | — |
| GET | `/orders/:id` | owner or staff | — |
| POST | `/orders` | W, Cu, A, BM | `{ type, tableId?, branchId?, deliveryAddress?, items:[{ menuItemId, quantity, notes? }] }` |
| PUT | `/orders/:id/status` | W, K, BM, A | `{ status }` |
| PUT | `/orders/:orderId/items/:itemId/status` | K, W, A, BM | `{ status }` |
| DELETE | `/orders/:id` | A, BM | — |

`type` is `DINE_IN` (needs `tableId`), `DELIVERY` (needs `deliveryAddress` + `branchId`), or `TAKEAWAY`.

### Payments — `/payments` (branch-scoped)
| Method | Path | Who | Body |
|--------|------|-----|------|
| POST | `/payments` | C, Cu, A, BM | `{ orderId, method }` (`CASH`/`CARD`/`ONLINE`) |
| GET | `/payments` | A, BM, C | — |
| GET | `/payments/:id` | A, BM, C | — |

### Reports — `/reports` (branch-scoped)
| Method | Path | Who |
|--------|------|-----|
| GET | `/reports/dashboard` | A, BM |
| GET | `/reports/sales?from=&to=` | A, BM |

---

## 6. A walk-through: full dine-in flow

This sequence makes a clean set of screenshots. Run each as a separate request, swapping the token.

1. **Login Manchester waiter** → save `{{token}}`.
2. **GET `/tables`** → copy an available table `id`.
3. **GET `/menu`** → copy a menu item `id`.
4. **POST `/orders`** (waiter):
   ```json
   {
     "type": "DINE_IN",
     "tableId": "<table id>",
     "items": [{ "menuItemId": "<menu id>", "quantity": 2 }]
   }
   ```
   → `201`, returns the order with a `branchId` matching Manchester. Copy the order `id`.
5. **Login Manchester kitchen** → new token. **PUT `/orders/:id/status`** `{ "status": "READY" }` → `200`.
6. **Login Manchester cashier** → new token. **POST `/payments`** `{ "orderId": "<id>", "method": "CARD" }` → `201` (order auto-completes, table frees).
7. **Login HQ** → **GET `/headquarters/dashboard`** → revenue/order counts now reflect the new order.

---

## 7. Status codes to expect

| Code | Meaning |
|------|---------|
| 200 | OK (read/update) |
| 201 | Created |
| 204 | Deleted (no body) |
| 400 | Validation error (missing/invalid field) |
| 401 | No / invalid token |
| 403 | Logged in but wrong role **or** cross-branch access |
| 404 | Not found |
| 409 | Conflict (e.g. order already paid, table occupied, branch not empty) |

---

## 8. RBAC & branch-isolation test cases (great for evidence)

Add a **Tests** script to each so Postman shows a green ✓/red ✗. These are the checks the assignment cares about.

**8.1 — 401 without a token**
Request: `GET {{baseUrl}}/branches` with **no** Authorization header.
```javascript
pm.test("401 without token", () => pm.response.to.have.status(401));
```

**8.2 — 403 wrong role**
Login as the Manchester **waiter**, then `GET {{baseUrl}}/headquarters/dashboard`.
```javascript
pm.test("403 waiter cannot view HQ", () => pm.response.to.have.status(403));
```

**8.3 — 200 right role**
Login as **HQ**, then `GET {{baseUrl}}/headquarters/dashboard`.
```javascript
pm.test("200 HQ can view dashboard", () => pm.response.to.have.status(200));
pm.test("has per-branch breakdown", () => {
  pm.expect(pm.response.json().branches.length).to.be.above(1);
});
```

**8.4 — Branch isolation (the key one)**
Login as the **London** manager (`{{lonToken}}`), `GET {{baseUrl}}/orders` with `Authorization: Bearer {{lonToken}}`.
```javascript
pm.test("London manager sees only one branch", () => {
  const branches = new Set(pm.response.json().map(o => o.branchId));
  pm.expect(branches.size).to.eql(1);
});
```
Then login as **Admin** and run the same `GET /orders`:
```javascript
pm.test("Admin sees all branches", () => {
  const branches = new Set(pm.response.json().map(o => o.branchId));
  pm.expect(branches.size).to.be.above(1);
});
```

**8.5 — Cross-branch 403**
As Admin, grab a Manchester order `id` from `GET /orders`. Then, with the **London** manager token, `GET {{baseUrl}}/orders/<that-manchester-id>`.
```javascript
pm.test("cross-branch read is forbidden", () => pm.response.to.have.status(403));
```

**8.6 — 400 missing field**
As Admin, `POST {{baseUrl}}/branches` with body `{ "city": "Leeds" }` (no `name`).
```javascript
pm.test("400 missing name", () => pm.response.to.have.status(400));
```

---

## 9. Organising the collection (recommended)

Create a **Collection** named `Steakz API` with folders that mirror the roles — it makes the screenshots self-explanatory:

```
Steakz API
├── 00 Auth            (login requests for each role → save tokens)
├── 01 Admin           (users, branches)
├── 02 Headquarters    (dashboard, reports, staff)
├── 03 Branch Manager  (orders, tables, reports — branch-scoped)
├── 04 Waiter          (create order, update status)
├── 05 Kitchen         (item/order status)
├── 06 Cashier         (payments)
├── 07 Customer        (menu, my orders, checkout)
└── 08 RBAC tests      (the §8 cases — 401 / 403 / isolation)
```

Run the whole folder with **Collection Runner** to get a pass/fail summary you can screenshot for the report.

---

## 10. Quick troubleshooting

- **Every request 401:** the `token` variable is empty or expired — re-run the login request; confirm the environment is selected (top-right).
- **403 on a request you expect to pass:** wrong role for that endpoint (check §5) or you're using a branch-staff token against another branch's record.
- **`ECONNREFUSED`:** the API isn't running (`npm run dev`) or PostgreSQL is down.
- **Empty lists for a branch manager:** expected — they only see their own branch. Use an Admin/HQ token to see everything.
