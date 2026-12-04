import { Router } from 'express';
import {
  OrderModel,
  ProductModel,
  CategoryModel,
  IngredientModel,
  DiningTableModel,
  ReservationModel,
  ShiftModel,
  StaffModel,
  UserModel,
} from '../models/index.js';
import { asyncHandler } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant } from '../middleware/auth.js';
import { computeDashboardStats } from '../utils/stats.js';
import { todayKey } from '../utils/format.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, loadUser, resolveTenant);

const ACTIVE_STATUSES = ['open', 'sent_to_kitchen', 'preparing', 'ready'];

// GET /api/dashboard
dashboardRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const now = new Date();
    const since = new Date(now);
    since.setDate(since.getDate() - 6);
    since.setHours(0, 0, 0, 0);

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    const [
      orders,
      lowStock,
      productCount,
      categoryCount,
      products,
      categories,
      tables,
      activeOrders,
      reservationsToday,
      openShifts,
    ] = await Promise.all([
      OrderModel.find({ restaurantId, createdAt: { $gte: since } }).lean(),
      IngredientModel.find({
        restaurantId,
        $expr: { $lte: ['$currentStock', '$reorderLevel'] },
      }).lean(),
      ProductModel.countDocuments({ restaurantId, isActive: true }),
      CategoryModel.countDocuments({ restaurantId }),
      ProductModel.find({ restaurantId }).select({ name: 1, categoryId: 1 }).lean(),
      CategoryModel.find({ restaurantId }).select({ name: 1 }).lean(),
      DiningTableModel.find({ restaurantId }).select({ label: 1 }).lean(),
      OrderModel.find({ restaurantId, status: { $in: ACTIVE_STATUSES } })
        .select({ orderNumber: 1, status: 1, total: 1, createdAt: 1, orderType: 1, tableId: 1 })
        .sort({ createdAt: -1 })
        .lean(),
      ReservationModel.find({ restaurantId, reservationDate: todayKey() })
        .select({ customerName: 1, reservationTime: 1, partySize: 1, status: 1 })
        .sort({ reservationTime: 1 })
        .lean(),
      ShiftModel.find({ restaurantId, clockOut: null })
        .select({ staffId: 1, clockIn: 1 })
        .sort({ clockIn: -1 })
        .lean(),
    ]);

    const stats = computeDashboardStats(orders as never);

    // Maps for category / table / staff enrichment.
    const categoryName = new Map(categories.map((c) => [String(c._id), c.name]));
    const productCategory = new Map(products.map((p) => [String(p._id), p.categoryId ? String(p.categoryId) : null]));
    const tableLabel = new Map(tables.map((t) => [String(t._id), t.label]));

    // Sales by category (from paid orders).
    const catTotals = new Map<string, number>();
    // Hourly sales today.
    const hourly = new Array(24).fill(0) as number[];
    for (const o of orders) {
      const status = (o as { status?: string }).status;
      const payments = (o as { payments?: unknown[] }).payments ?? [];
      if (status === 'cancelled' || payments.length === 0) continue;
      const created = new Date((o as { createdAt: Date }).createdAt);
      if (created >= todayStart) hourly[created.getHours()] += Number((o as { total?: number }).total ?? 0);
      for (const it of (o as { items?: { productId: unknown; quantity: number; unitPrice: number }[] }).items ?? []) {
        const cid = productCategory.get(String(it.productId));
        const name = cid ? categoryName.get(cid) ?? 'Uncategorized' : 'Uncategorized';
        catTotals.set(name, (catTotals.get(name) ?? 0) + it.quantity * Number(it.unitPrice));
      }
    }

    // Trend vs yesterday.
    const paid = orders.filter(
      (o) => (o as { status?: string }).status !== 'cancelled' && ((o as { payments?: unknown[] }).payments?.length ?? 0) > 0,
    );
    const sum = (list: typeof paid) => list.reduce((s, o) => s + Number((o as { total?: number }).total ?? 0), 0);
    const todaysPaid = paid.filter((o) => new Date((o as { createdAt: Date }).createdAt) >= todayStart);
    const yesterPaid = paid.filter((o) => {
      const c = new Date((o as { createdAt: Date }).createdAt);
      return c >= yesterdayStart && c < todayStart;
    });
    const salesToday = sum(todaysPaid);
    const salesYesterday = sum(yesterPaid);
    const pct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : cur > 0 ? 100 : 0);

    // Recent orders (last 8).
    const recentOrders = [...orders]
      .sort((a, b) => new Date((b as { createdAt: Date }).createdAt).getTime() - new Date((a as { createdAt: Date }).createdAt).getTime())
      .slice(0, 8)
      .map((o) => ({
        id: String((o as { _id: unknown })._id),
        orderNumber: (o as { orderNumber?: number }).orderNumber,
        status: (o as { status?: string }).status,
        total: Number((o as { total?: number }).total ?? 0),
        orderType: (o as { orderType?: string }).orderType,
        tableLabel: (o as { tableId?: unknown }).tableId ? tableLabel.get(String((o as { tableId: unknown }).tableId)) ?? null : null,
        itemCount: ((o as { items?: unknown[] }).items ?? []).length,
        createdAt: (o as { createdAt: Date }).createdAt,
      }));

    // Staff on shift (join names).
    const staffIds = [...new Set(openShifts.map((s) => String(s.staffId)))];
    const staffDocs = staffIds.length
      ? await StaffModel.find({ _id: { $in: staffIds } }).select({ userId: 1, role: 1 }).lean()
      : [];
    const userIds = [...new Set(staffDocs.map((s) => String(s.userId)))];
    const userDocs = userIds.length
      ? await UserModel.find({ _id: { $in: userIds } }).select({ fullName: 1, email: 1 }).lean()
      : [];
    const userName = new Map(userDocs.map((u) => [String(u._id), u.fullName || u.email]));
    const staffById = new Map(staffDocs.map((s) => [String(s._id), s]));
    const staffOnShift = openShifts.map((s) => {
      const member = staffById.get(String(s.staffId));
      return {
        id: String(s._id),
        role: member?.role ?? null,
        name: member ? userName.get(String(member.userId)) ?? null : null,
        clockIn: s.clockIn,
      };
    });

    const openOrders = {
      open: activeOrders.filter((o) => o.status === 'open').length,
      sent_to_kitchen: activeOrders.filter((o) => o.status === 'sent_to_kitchen').length,
      preparing: activeOrders.filter((o) => o.status === 'preparing').length,
      ready: activeOrders.filter((o) => o.status === 'ready').length,
      total: activeOrders.length,
    };

    res.json({
      ...stats,
      lowStock: lowStock.map((i) => ({
        id: String(i._id),
        name: i.name,
        currentStock: i.currentStock,
        reorderLevel: i.reorderLevel,
        unit: i.unit,
      })),
      productCount,
      categoryCount,
      recentOrders,
      openOrders,
      salesByCategory: [...catTotals.entries()]
        .map(([category, total]) => ({ category, total }))
        .sort((a, b) => b.total - a.total),
      hourlySales: hourly.map((total, hour) => ({ hour, total })),
      reservationsToday: reservationsToday.map((r) => ({
        id: String(r._id),
        customerName: r.customerName,
        reservationTime: r.reservationTime,
        partySize: r.partySize,
        status: r.status,
      })),
      staffOnShift,
      trend: {
        salesToday,
        salesYesterday,
        salesDeltaPct: pct(salesToday, salesYesterday),
        ordersToday: todaysPaid.length,
        ordersYesterday: yesterPaid.length,
        ordersDeltaPct: pct(todaysPaid.length, yesterPaid.length),
      },
    });
  }),
);