import { Router } from 'express';
import { OrderModel, ProductModel, CategoryModel, IngredientModel } from '../models/index.js';
import { asyncHandler } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant } from '../middleware/auth.js';
import { computeDashboardStats } from '../utils/stats.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/dashboard
dashboardRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const since = new Date();
    since.setDate(since.getDate() - 6);
    since.setHours(0, 0, 0, 0);

    const [orders, lowStock, productCount, categoryCount] = await Promise.all([
      OrderModel.find({ restaurantId, createdAt: { $gte: since } }).lean(),
      IngredientModel.find({
        restaurantId,
        $expr: { $lte: ['$currentStock', '$reorderLevel'] },
      }).lean(),
      ProductModel.countDocuments({ restaurantId, isActive: true }),
      CategoryModel.countDocuments({ restaurantId }),
    ]);

    const stats = computeDashboardStats(orders as never);
    res.json({
      ...stats,
      lowStock: lowStock.map((i) => ({ id: String(i._id), name: i.name, currentStock: i.currentStock, reorderLevel: i.reorderLevel, unit: i.unit })),
      productCount,
      categoryCount,
    });
  }),
);