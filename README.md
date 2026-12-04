# Tasty Grill — Restaurant POS & Management

**A complete, computer-deployed point-of-sale and management system for cafés, bars, and restaurants.** Single-tenant, single-owner, and tailored for **Tasty Grill** (all money in **PGK / Kina, `K` prefix**).

Tasty Grill covers the full operation: POS & payments, orders, kitchen display, tables, products & categories, inventory with recipe auto-depletion, recipes, bills, cashup, reports, accounting & expenses, loyalty, reservations, promotions, digital menu, online ordering, staff & shifts, messages, year-end close, settings, an owner overview, and a platform-admin console.

## Highlights

- **POS** — category tabs, dine-in/takeaway/delivery, table select, product grid, full-page checkout, discounts, split payments, cash/change, hold & resume, printable thermal receipts.
- **Kitchen Display** — dark KDS, wait timers, rush/recall/void, drag-and-drop, item-level bump, sound + desktop notifications, and **kitchen items only** (drinks/ready items skip the KDS via `needsKitchen`).
- **Inventory** — stock movements log, valuation, suppliers, low-stock alerts, and **automatic depletion from recipes when an order is served**.
- **Public menu & online ordering** — dark animated hero slider, category filters, cart, order-type + table selection, confetti confirmation.
- **Reports & exports** — styled CSV exports (UTF-8 BOM, proper escaping) across every module.
- **Platform admin** — manage businesses, plans, users, and messages.

## Tech stack (MEAN)

- **MongoDB** + **Mongoose**
- **Express** + **Node.js** (TypeScript REST API)
- **Angular 19** (standalone components, signals)
- Auth: **JWT + bcrypt** (Bearer token + `x-restaurant-id` tenant header)

## Layout

```
server/    Express + Mongoose API (TypeScript)
client/    Angular application (TypeScript)
```

## Getting started

```bash
npm install
cp .env.example .env        # set MONGODB_URI (replica set) and JWT_SECRET
npm run seed                # optional demo owner + starter menu
npm run dev                 # server :4000, Angular :4200
```

> **Production:** use a MongoDB **replica set** (transactions are required) and set a strong `JWT_SECRET` and `CORS_ORIGIN`.

### Demo account (after `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Owner (also platform admin) | demo@kai.pos | Demo12345 |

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

- **Single owner:** one account is both the restaurant owner and platform admin.
- **Multi-tenant core:** every restaurant-scoped document carries `restaurantId`; the API scopes queries to the signed-in user's active membership.
- **Roles & plans:** `owner | manager | cashier | kitchen | waiter`, gated by plan (`starter | business | professional`).
- **Orders:** `POST /api/orders` (POS, payment taken) or `POST /api/public/orders` (online, unpaid). Per-restaurant daily order numbers use an atomic counter.
- **Kitchen routing:** products have `needsKitchen`; only those items appear on the KDS and deplete stock when served.
- **Currency:** PGK (`K` prefix) everywhere.

## API surface (selected)

`/api/auth`, `/api/categories`, `/api/products`, `/api/tables`, `/api/orders`,
`/api/kitchen`, `/api/dashboard`, `/api/restaurants`, `/api/inventory`, `/api/recipes`,
`/api/shifts`, `/api/cashup`, `/api/staff`, `/api/reports`, `/api/loyalty`,
`/api/reservations`, `/api/promotions`, `/api/accounting`, `/api/digital-menu`,
`/api/online-order-settings`, `/api/year-end-close`, `/api/notifications`,
`/api/messages`, `/api/owner`, `/api/admin`, `/api/public`.

## More

- [About](ABOUT.md)
- [Changelog / Releases](CHANGELOG.md)
- [Agent guide](AGENTS.md)