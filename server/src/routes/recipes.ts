import { Router } from 'express';
import { RecipeModel, IngredientModel, ProductModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const recipesRouter = Router();
recipesRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/recipes — enriched with ingredient names, cost and can-make
recipesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const [recipes, ingredients, products] = await Promise.all([
      RecipeModel.find({ restaurantId }).lean(),
      IngredientModel.find({ restaurantId }).select({ name: 1, unit: 1, unitCost: 1, currentStock: 1 }).lean(),
      ProductModel.find({ restaurantId }).select({ name: 1, price: 1 }).lean(),
    ]);
    const ingById = new Map(ingredients.map((i) => [String(i._id), i]));
    const prodById = new Map(products.map((p) => [String(p._id), p]));
    const result = recipes.map((r) => {
      const ing = ingById.get(String(r.ingredientId));
      const unitCost = Number(ing?.unitCost ?? 0);
      const lineCost = Math.round(r.quantityRequired * unitCost * 100) / 100;
      const canMake = ing ? Number(ing.currentStock ?? 0) >= r.quantityRequired : true;
      const product = prodById.get(String(r.productId));
      return {
        ...serialize(r),
        ingredientName: ing?.name ?? null,
        unit: ing?.unit ?? null,
        unitCost,
        lineCost,
        canMake,
        productName: product?.name ?? null,
        productPrice: product ? Number(product.price) : null,
      };
    });
    res.json(result);
  }),
);

// POST /api/recipes
recipesRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const productId = String(req.body.productId ?? '');
    const ingredientId = String(req.body.ingredientId ?? '');
    const quantityRequired = Number(req.body.quantityRequired);
    if (!productId || !ingredientId) throw new ApiError(400, 'Product and ingredient are required');
    if (!(quantityRequired > 0)) throw new ApiError(400, 'Quantity must be greater than zero');
    const recipe = await RecipeModel.create({
      restaurantId: req.tenant!.restaurantId,
      productId,
      ingredientId,
      quantityRequired,
      prepSteps: req.body.prepSteps ?? null,
      allergens: req.body.allergens ?? null,
    });
    res.status(201).json(serialize(recipe));
  }),
);

// PUT /api/recipes/:id — edit quantity / ingredient / prep / allergens
recipesRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    if (req.body.quantityRequired !== undefined) {
      const q = Number(req.body.quantityRequired);
      if (!(q > 0)) throw new ApiError(400, 'Quantity must be greater than zero');
      update.quantityRequired = q;
    }
    if (req.body.ingredientId !== undefined) update.ingredientId = req.body.ingredientId;
    for (const key of ['prepSteps', 'allergens'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const recipe = await RecipeModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!recipe) throw new ApiError(404, 'Recipe not found');
    res.json(serialize(recipe));
  }),
);

// DELETE /api/recipes/:id
recipesRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const recipe = await RecipeModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!recipe) throw new ApiError(404, 'Recipe not found');
    res.json({ ok: true });
  }),
);