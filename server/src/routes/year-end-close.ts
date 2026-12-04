import { Router } from 'express';
import { OrderModel, ExpenseModel, CashupModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const yearEndCloseRouter = Router();
yearEndCloseRouter.use(requireAuth, loadUser, resolveTenant, requireRole('owner', 'manager'));

// GET /api/year-end-close?year=YYYY
yearEndCloseRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const year = Number(req.query.year ?? new Date().getFullYear());
    if (!Number.isInteger(year)) throw new ApiError(400, 'Invalid year');
    const start = new Date(`${year}-01-01T00:00:00`);
    const end = new Date(`${year}-12-31T23:59:59.999`);
    const restaurantId = req.tenant!.restaurantId;
    const [orders, expenses, cashups, locks] = await Promise.all([
      OrderModel.find({ restaurantId, status: { $ne: 'cancelled' }, createdAt: { $gte: start, $lte: end } }).lean(),
      ExpenseModel.find({ restaurantId, createdAt: { $gte: start, $lte: end } }).lean(),
      CashupModel.find({ restaurantId, closedAt: { $gte: start, $lte: end } }).lean(),
      // year-end locks are stored as expenses with category 'YearEndLock' (no schema change)
      ExpenseModel.find({ restaurantId, category: 'YearEndLock', note: String(year) }).lean(),
    ]);

    const totalSales = orders.reduce((s, o) => s + Number(o.total), 0);
    const totalTax = orders.reduce((s, o) => s + Number(o.tax), 0);
    const totalExpenses = expenses.filter((e) => e.category !== 'YearEndLock').reduce((s, e) => s + Number(e.amount), 0);
    const totalDiscounts = orders.reduce((s, o) => s + Number(o.discountAmount ?? 0), 0);
    const totalRefunds = orders.reduce((s, o) => s + (o.refunds ?? []).reduce((a, r) => a + Number(r.amount), 0), 0);
    const totalDelivery = orders.reduce((s, o) => s + Number(o.deliveryFee ?? 0), 0);

    // Monthly breakdown
    const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, sales: 0, orders: 0 }));
    for (const o of orders) {
      const m = new Date(o.createdAt).getMonth();
      months[m].sales += Number(o.total);
      months[m].orders += 1;
    }

    const bestMonth = months.reduce((best, m) => (m.sales > best.sales ? m : best), months[0]);

    res.json({
      year,
      orderCount: orders.length,
      totalSales,
      totalTax,
      totalExpenses,
      totalDiscounts: Math.round(totalDiscounts * 100) / 100,
      totalRefunds: Math.round(totalRefunds * 100) / 100,
      totalDelivery: Math.round(totalDelivery * 100) / 100,
      netSales: totalSales - totalExpenses,
      avgOrderValue: orders.length ? totalSales / orders.length : 0,
      cashupCount: cashups.length,
      cashups: serialize(cashups),
      months: months.map((m) => ({ month: m.month, sales: Math.round(m.sales * 100) / 100, orders: m.orders })),
      bestMonth: bestMonth ? { month: bestMonth.month, sales: Math.round(bestMonth.sales * 100) / 100 } : null,
      locked: locks.length > 0,
      lockedAt: locks[0]?.createdAt ?? null,
    });
  }),
);

// POST /api/year-end-close/lock — { year }
yearEndCloseRouter.post(
  '/lock',
  asyncHandler(async (req, res) => {
    const year = Number(req.body.year);
    if (!Number.isInteger(year)) throw new ApiError(400, 'Invalid year');
    const restaurantId = req.tenant!.restaurantId;
    const existing = await ExpenseModel.exists({ restaurantId, category: 'YearEndLock', note: String(year) });
    if (existing) throw new ApiError(409, 'This year is already locked');
    await ExpenseModel.create({
      restaurantId,
      category: 'YearEndLock',
      amount: 0,
      note: String(year),
      createdBy: req.authUser!.id,
    });
    res.json({ ok: true, year, locked: true });
  }),
);

// POST /api/year-end-close/unlock — { year }
yearEndCloseRouter.post(
  '/unlock',
  asyncHandler(async (req, res) => {
    const year = Number(req.body.year);
    if (!Number.isInteger(year)) throw new ApiError(400, 'Invalid year');
    await ExpenseModel.deleteMany({ restaurantId: req.tenant!.restaurantId, category: 'YearEndLock', note: String(year) });
    res.json({ ok: true, year, locked: false });
  }),
);