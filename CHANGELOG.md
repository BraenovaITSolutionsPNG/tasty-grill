# Changelog / Releases

All notable changes to Tasty Grill. Versioning: `MAJOR.MINOR.PATCH`.

## [1.0.0] — 2026-12-04

First complete, production-ready build.

### Added
- **POS**: category tabs, dine-in/takeaway/delivery, table select, product grid, full-page checkout, discounts, split payments, cash/change, hold & resume, thermal receipt printing with B/W logo.
- **Kitchen Display**: dark KDS, wait timers, rush/recall/void, drag-and-drop, item-level bump, sound + desktop notifications, kitchen-only item routing (`needsKitchen`).
- **Inventory**: stock movement log, valuation, suppliers, low-stock alerts, and recipe-based auto-depletion on serve.
- **Products**: device image upload (stored in DB), SKU, cost, variants, needsKitchen, bulk actions, CSV export.
- **Categories**: image, description, color, active, parent, product counts, bulk assign.
- **Orders / Bills**: status filters, search, summaries, detail + payment/refund, CSV export, auto-refresh.
- **Cashup**: snapshot breakdown, duplicate-close guard, reopen/void.
- **Reports**: daily/category/hourly breakdowns, previous-period comparison, CSV export.
- **Accounting Expenses**: categories, receipt images, recurring, edit, CSV export.
- **Loyalty**: atomic redeem, transaction history, rewards, tiers.
- **Reservations**: table conflict check, deposit, status flow.
Promotions, digital menu, online ordering, staff, shifts, messages, year-end close, settings, owner overview, admin console.
- **Public menu & online ordering**: dark animated hero slider, category filters, cart, order types, confetti confirmation.
- Styled CSV exports (UTF-8 BOM, escaping) across all modules.

### Changed
- Single owner account (owner is also platform admin).
- Login lands on the Dashboard for all users.
- Grouped, collapsible sidebar with version badge.

### Security
- Configurable CORS, security headers, auth rate limiting, JWT secret enforcement in production, error masking.

### Notes
- Requires a MongoDB **replica set** (transactions).
- Default demo owner: `demo@kai.pos` / `Demo12345`.