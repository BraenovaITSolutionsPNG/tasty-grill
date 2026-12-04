import { Router } from 'express';
import { CategoryModel, ProductModel, DiningTableModel, PromotionModel, RecipeModel, IngredientModel } from '../models/index.js';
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
    const [categories, products, tables, promotions, recipes, ingredients] = await Promise.all([
      CategoryModel.find({ restaurantId: restaurantId }).sort({ sortOrder: 1 }).lean(),
      ProductModel.find({ restaurantId: restaurantId, isActive: true }).sort({ sortOrder: 1 }).lean(),
      DiningTableModel.find({ restaurantId: restaurantId }).sort({ label: 1 }).lean(),
      PromotionModel.find({ restaurantId: restaurantId, isActive: true }).sort({ sortOrder: 1 }).lean(),
      RecipeModel.find({ restaurantId: restaurantId }).select({ productId: 1, ingredientId: 1, quantityRequired: 1 }).lean(),
      IngredientModel.find({ restaurantId: restaurantId }).select({ currentStock: 1 }).lean(),
    ]);
    const ingStock = new Map(ingredients.map((i) => [String(i._id), Number(i.currentStock ?? 0)]));
    const byProduct = new Map<string, { ingredientId: string; qty: number }[]>();
    for (const r of recipes) {
      const key = String(r.productId);
      const list = byProduct.get(key) ?? [];
      list.push({ ingredientId: String(r.ingredientId), qty: r.quantityRequired });
      byProduct.set(key, list);
    }
    const withAvailability = products.map((p) => {
      const recipe = byProduct.get(String(p._id)) ?? [];
      const available = recipe.length === 0 ? true : recipe.every((r) => Number(ingStock.get(r.ingredientId) ?? 0) >= r.qty);
      return { ...serialize(p), available };
    });
    res.json({
      categories: serialize(categories),
      products: withAvailability,
      tables: serialize(tables),
      promotions: serialize(promotions),
    });
  }),
);