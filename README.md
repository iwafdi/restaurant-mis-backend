# Restaurant MIS — Backend

REST API for a restaurant Management Information System. Supports two service
modes: **dine-in** (serve → then pay) and **online delivery** (pay → then serve).

**Stack:** Node.js · Express 5 · PostgreSQL · Prisma 6 · JWT auth · bcrypt

## Setup

```bash
npm install
cp .env.example .env      # then edit DATABASE_URL / JWT_SECRET
npx prisma migrate dev    # create tables
npm run seed              # load demo data + staff accounts
npm run dev               # start on http://localhost:4000
```

### Environment variables (`.env`)

| Var | Description |
|-----|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign JWTs |
| `PORT` | API port (default 4000) |
| `CLIENT_URL` | Allowed CORS origin (frontend URL) |

## Seeded accounts

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `admin@restaurant.es` | `Admin@1234` |
| Manager | `manager@restaurant.es` | `Manager@1234` |
| Waiter | `waiter@restaurant.es` | `Waiter@1234` |
| Cashier | `cashier@restaurant.es` | `Cashier@1234` |
| Kitchen | `kitchen@restaurant.es` | `Kitchen@1234` |
| Customer | `customer@restaurant.es` | `Customer@1234` |

## API endpoints + access control

Auth via JWT in `Authorization: Bearer <token>`. Roles enforced by
`requireRole(...roles)` middleware.

| Method | Endpoint | Access (roles) | Description |
|--------|----------|----------------|-------------|
| POST | `/api/auth/register` | Public | Register a customer account |
| POST | `/api/auth/login` | Public | Login, returns JWT |
| GET | `/api/auth/me` | Any authenticated | Current user profile |
| GET | `/api/users` | Admin | List all users |
| POST | `/api/users` | Admin | Create staff user (set role) |
| GET | `/api/users/:id` | Admin | Get user |
| PUT | `/api/users/:id` | Admin | Update user / role |
| DELETE | `/api/users/:id` | Admin | Delete user |
| GET | `/api/categories` | Public | List categories |
| POST | `/api/categories` | Admin, Manager | Create category |
| PUT | `/api/categories/:id` | Admin, Manager | Update category |
| DELETE | `/api/categories/:id` | Admin | Delete category |
| GET | `/api/menu` | Public | List menu items |
| GET | `/api/menu/:id` | Public | Menu item detail |
| POST | `/api/menu` | Admin, Manager | Create menu item |
| PUT | `/api/menu/:id` | Admin, Manager | Update menu item |
| DELETE | `/api/menu/:id` | Admin | Delete menu item |
| GET | `/api/tables` | Admin, Manager, Waiter | List tables + status |
| POST | `/api/tables` | Admin, Manager | Create table |
| PUT | `/api/tables/:id` | Admin, Manager, Waiter | Update table / status |
| DELETE | `/api/tables/:id` | Admin | Delete table |
| GET | `/api/orders` | Admin, Manager, Cashier, Kitchen, Waiter | List orders (filter by status/type) |
| GET | `/api/orders/my` | Customer | Own orders |
| GET | `/api/orders/:id` | Authenticated (role or owner) | Order detail |
| POST | `/api/orders` | Waiter (dine-in), Customer (delivery) | Create order |
| PUT | `/api/orders/:id/status` | Waiter, Kitchen, Manager | Update order status |
| PUT | `/api/orders/:orderId/items/:itemId/status` | Kitchen, Waiter | Update item prep status |
| DELETE | `/api/orders/:id` | Admin, Manager | Cancel/delete order |
| POST | `/api/payments` | Cashier (dine-in), Customer (online) | Create payment / pay |
| GET | `/api/payments` | Admin, Manager, Cashier | List payments |
| GET | `/api/payments/:id` | Admin, Manager, Cashier | Payment detail |
| GET | `/api/reports/dashboard` | Admin, Manager | KPIs (orders today, revenue, etc.) |
| GET | `/api/reports/sales` | Admin, Manager | Sales over date range |

> Note: the `/api/users` CRUD endpoints are part of the admin user-management
> feature (see frontend Admin → Users).

## Business rules

- Passwords hashed with bcrypt (10 rounds). JWT payload `{ id, role }`, 7-day expiry.
- Order totals are computed server-side from `unitPrice × quantity` (client totals are ignored).
- Creating a `DINE_IN` order sets the table to `OCCUPIED`; completing/cancelling it (or paying at the till) frees the table.
- A `DELIVERY` order cannot advance past `PENDING` until its payment is `PAID`.

## Scripts

| Script | Action |
|--------|--------|
| `npm run dev` | Start with nodemon |
| `npm start` | Start (production) |
| `npm run seed` | Reset + seed demo data |
| `npm run prisma:deploy` | Apply migrations (deployment) |

## Deployment

Deploy to Render/Railway with a PostgreSQL instance:
- Build: `npm install && npx prisma migrate deploy && npm run seed`
- Start: `node src/index.js`
- Env: `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`
