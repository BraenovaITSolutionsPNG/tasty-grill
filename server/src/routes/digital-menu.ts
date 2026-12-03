import { Router } from 'express';
import { CategoryModel, ProductModel, DiningTableModel, PromotionModel } from '../models/index.js';
import { asyncHandler } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { requirePlan } from '../middleware/plan.js';
import { serialize } from '../utils/serialize.js';

export const digitalMenuRouter = Router();
digitalMenuRouter.use(requireAuth, loadUser, resolveTenant, requireRole('owner', 'manager'), requirePlan('/digital-menu'));

// GET /api/digital-menu — full menu data for the owner preview/editor
digitalMenuRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const [categories, products, tables, promotions] = await Promise.all([
      CategoryModel.find({ restaurantId }).sort({ sortOrder: 1 }).lean(),
      ProductModel.find({ restaurantId }).sort({ sortOrder: 1 }).lean(),
      DiningTableModel.find({ restaurantId }).sort({ label: 1 }).lean(),
      PromotionModel.find({ restaurantId }).sort({ sortOrder: 1 }).lean(),
    ]);
    res.json({
      categories: serialize(categories),
      products: serialize(products),
      tables: serialize(tables),
      promotions: serialize(promotions),
    });
  }),
);