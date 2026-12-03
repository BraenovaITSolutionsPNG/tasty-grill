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
    const start = new Date(`${year}-01-01T00:00:00`);
    const end = new Date(`${year}-12-31T23:59:59.999`);
    const restaurantId = req.tenant!.restaurantId;
    const [orders, expenses, cashups] = await Promise.all([
      OrderModel.find({ restaurantId, status: { $ne: 'cancelled' }, createdAt: { $gte: start, $lte: end } }).lean(),
      ExpenseModel.find({ restaurantId, createdAt: { $gte: start, $lte: end } }).lean(),
      CashupModel.find({ restaurantId, closedAt: { $gte: start, $lte: end } }).lean(),
    ]);
    const totalSales = orders.reduce((s, o) => s + Number(o.total), 0);
    const totalTax = orders.reduce((s, o) => s + Number(o.tax), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
    res.json({
      year,
      orderCount: orders.length,
      totalSales,
      totalTax,
      totalExpenses,
      netSales: totalSales - totalExpenses,
      cashupCount: cashups.length,
      cashups: serialize(cashups),
    });
  }),
);