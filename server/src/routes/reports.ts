import { Router } from 'express';
import { OrderModel, ExpenseModel, ProductModel, CategoryModel } from '../models/index.js';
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

    // Previous window of equal length, immediately before `from`.
    const spanMs = to.getTime() - from.getTime();
    const prevFrom = new Date(from.getTime() - spanMs);
    const prevTo = new Date(from.getTime() - 1);

    const [orders, expenses, prevOrders, products, categories] = await Promise.all([
      OrderModel.find({ restaurantId, status: { $ne: 'cancelled' }, createdAt: { $gte: from, $lte: to } }).lean(),
      ExpenseModel.find({ restaurantId, createdAt: { $gte: from, $lte: to } }).lean(),
      OrderModel.find({ restaurantId, status: { $ne: 'cancelled' }, createdAt: { $gte: prevFrom, $lte: prevTo } }).select({ total: 1 }).lean(),
      ProductModel.find({ restaurantId }).select({ categoryId: 1 }).lean(),
      CategoryModel.find({ restaurantId }).select({ name: 1 }).lean(),
    ]);

    const totalSales = orders.reduce((s, o) => s + Number(o.total), 0);
    const totalTax = orders.reduce((s, o) => s + Number(o.tax), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const discountsTotal = orders.reduce((s, o) => s + Number(o.discountAmount ?? 0), 0);
    const refundsTotal = orders.reduce((s, o) => s + (o.refunds ?? []).reduce((a, r) => a + Number(r.amount), 0), 0);

    const productCat = new Map(products.map((p) => [String(p._id), p.categoryId ? String(p.categoryId) : null]));
    const catName = new Map(categories.map((c) => [String(c._id), c.name]));

    const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
    const splitMap = new Map<string, number>();
    const dailyMap = new Map<string, number>();
    const catMap = new Map<string, number>();
    const hourly = new Array(24).fill(0) as number[];
    for (const o of orders) {
      const created = new Date(o.createdAt);
      const key = todayKey(created);
      dailyMap.set(key, (dailyMap.get(key) ?? 0) + Number(o.total));
      hourly[created.getHours()] += Number(o.total);
      for (const it of o.items ?? []) {
        const cur = productMap.get(it.productName) ?? { name: it.productName, qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += it.quantity * Number(it.unitPrice);
        productMap.set(it.productName, cur);
        const cid = productCat.get(String(it.productId));
        const cname = cid ? catName.get(cid) ?? 'Uncategorized' : 'Uncategorized';
        catMap.set(cname, (catMap.get(cname) ?? 0) + it.quantity * Number(it.unitPrice));
      }
      for (const p of o.payments ?? []) {
        splitMap.set(p.method, (splitMap.get(p.method) ?? 0) + Number(p.amount));
      }
    }

    const prevSales = prevOrders.reduce((s, o) => s + Number(o.total), 0);
    const prevCount = prevOrders.length;
    const pct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : cur > 0 ? 100 : 0);

    res.json({
      range: { from: from.toISOString(), to: to.toISOString() },
      orderCount: orders.length,
      totalSales,
      totalTax,
      totalExpenses,
      totalDiscounts: Math.round(discountsTotal * 100) / 100,
      totalRefunds: Math.round(refundsTotal * 100) / 100,
      netSales: totalSales - totalExpenses,
      avgOrderValue: orders.length ? totalSales / orders.length : 0,
      topProducts: [...productMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 20),
      paymentSplit: [...splitMap.entries()].map(([method, amount]) => ({ method, amount })),
      dailySales: [...dailyMap.entries()].sort().map(([date, total]) => ({ date, total })),
      salesByCategory: [...catMap.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total),
      hourlySales: hourly.map((total, hour) => ({ hour, total })),
      expensesByCategory: expenses.reduce<Record<string, number>>((acc, e) => {
        acc[e.category] = (acc[e.category] ?? 0) + Number(e.amount);
        return acc;
      }, {}),
      comparison: {
        prevSales,
        prevOrders: prevCount,
        salesDeltaPct: pct(totalSales, prevSales),
        ordersDeltaPct: pct(orders.length, prevCount),
      },
    });
  }),
);