# Tasty Grill POS

**Restaurant point of sale & management** — a computer-deployed system for a single restaurant business.

Tasty Grill is a computer-deployed restaurant point-of-sale and management system. It covers
authentication, restaurant auto-provisioning, Products & Categories, the POS/sales
screen with cart & payments (Cash / EFTPOS / Bank Transfer / BSP / Kina Bank / ANZ /
Westpac / Other), receipt printing, orders, a sales dashboard, tables, kitchen
display, inventory & recipes, shifts, cashup, staff roles, reports, loyalty,
reservations, promotions, a digital menu, online ordering, accounting, year-end
close, and a platform admin console. All money is formatted in **PGK (Kina, `K` prefix)**.

## Tech stack (MEAN)

- **MongoDB** + **Mongoose** (database)
- **Express** + **Node.js** (REST API, TypeScript)
- **Angular** (frontend SPA, TypeScript)
- Auth: **JWT + bcrypt** (Bearer token + `x-restaurant-id` tenant header)

## Layout

```
server/    Express + Mongoose API (TypeScript)
client/    Angular application (TypeScript)
```

## Getting started

```bash
npm install
cp .env.example .env        # then edit MONGODB_URI / JWT_SECRET
npm run seed                # optional demo tenant + starter menu
npm run dev                 # server :4000, Angular :4200
```

### Demo accounts (after `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Platform admin | admin@kai.pos | Admin12345 |
| Restaurant owner | demo@kai.pos | Demo12345 |

## Scripts

```bash
npm run dev          # run server + client together
npm run dev:server   # API only (http://localhost:4000)
npm run dev:client   # Angular only (http://localhost:4200)
npm run build        # build both
npm run start        # serve the built API
npm run seed         # seed demo data
npm run lint         # lint both workspaces
```

## Architecture notes

- **Multi-tenant:** every restaurant-scoped document carries `restaurantId`. The API
  resolves the signed-in user's active staff membership (via `x-restaurant-id` or the
  first membership) and scopes every query to it.
- **Auth:** `POST /api/auth/signup` provisions a business (inactive), restaurant, owner
  staff and a starter menu; `POST /api/auth/login` returns a JWT. The Angular
  `authInterceptor` attaches the token and active restaurant header.
- **Roles & plans:** `owner | manager | cashier | kitchen | waiter`, gated by plan
  (`starter | business | professional`) on both server and client.
- **Orders:** created through `POST /api/orders` (POS, payment taken) or
  `POST /api/public/orders` (self-service/online, unpaid). Per-restaurant daily order
  numbers come from an atomic counter.
- **Currency:** PGK (`K` prefix) everywhere.

## API surface (selected)

`/api/auth`, `/api/categories`, `/api/products`, `/api/tables`, `/api/orders`,
`/api/kitchen`, `/api/dashboard`, `/api/restaurants`, `/api/inventory`, `/api/recipes`,
`/api/shifts`, `/api/cashup`, `/api/staff`, `/api/reports`, `/api/loyalty`,
`/api/reservations`, `/api/promotions`, `/api/accounting`, `/api/digital-menu`,
`/api/online-order-settings`, `/api/year-end-close`, `/api/subscriptions`,
`/api/notifications`, `/api/messages`, `/api/site-content`, `/api/upload`,
`/api/admin`, `/api/public`.