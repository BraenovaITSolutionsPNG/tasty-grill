import { Router } from 'express';
import { OrderModel, ExpenseModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { todayKey } from '../utils/format.js';

export const reportsRouter = Router();
reportsRouter.use(requireAuth, loadUser, resolveTenant, requireRole('owner', 'manager'));

// GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD
reportsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const from = req.query.from ? new Date(`${req.query.from}T00:00:00`) : new Date(new Date().setDate(new Date().getDate() - 29));
    const to = req.query.to ? new Date(`${req.query.to}T23:59:59.999`) : new Date();
    if (isNaN(from.getTime()) || isNaN(to.getTime())) throw new ApiError(400, 'Invalid date range');
    const restaurantId = req.tenant!.restaurantId;

    const [orders, expenses] = await Promise.all([
      OrderModel.find({ restaurantId, status: { $ne: 'cancelled' }, createdAt: { $gte: from, $lte: to } }).lean(),
      ExpenseModel.find({ restaurantId, createdAt: { $gte: from, $lte: to } }).lean(),
    ]);

    const totalSales = orders.reduce((s, o) => s + Number(o.total), 0);
    const totalTax = orders.reduce((s, o) => s + Number(o.tax), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);

    const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
    const splitMap = new Map<string, number>();
    const dailyMap = new Map<string, number>();
    for (const o of orders) {
      const key = todayKey(new Date(o.createdAt));
      dailyMap.set(key, (dailyMap.get(key) ?? 0) + Number(o.total));
      for (const it of o.items ?? []) {
        const cur = productMap.get(it.productName) ?? { name: it.productName, qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += it.quantity * Number(it.unitPrice);
        productMap.set(it.productName, cur);
      }
      for (const p of o.payments ?? []) {
        splitMap.set(p.method, (splitMap.get(p.method) ?? 0) + Number(p.amount));
      }
    }

    res.json({
      range: { from: from.toISOString(), to: to.toISOString() },
      orderCount: orders.length,
      totalSales,
      totalTax,
      totalExpenses,
      netSales: totalSales - totalExpenses,
      avgOrderValue: orders.length ? totalSales / orders.length : 0,
      topProducts: [...productMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 20),
      paymentSplit: [...splitMap.entries()].map(([method, amount]) => ({ method, amount })),
      dailySales: [...dailyMap.entries()].sort().map(([date, total]) => ({ date, total })),
      expensesByCategory: expenses.reduce<Record<string, number>>((acc, e) => {
        acc[e.category] = (acc[e.category] ?? 0) + Number(e.amount);
        return acc;
      }, {}),
    });
  }),
);