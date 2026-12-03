import { Router } from 'express';
import { RecipeModel, IngredientModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const recipesRouter = Router();
recipesRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/recipes — enriched with ingredient names
recipesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const recipes = await RecipeModel.find({ restaurantId: req.tenant!.restaurantId }).lean();
    const ingredientIds = [...new Set(recipes.map((r) => String(r.ingredientId)))];
    const ingredients = await IngredientModel.find({ _id: { $in: ingredientIds } }).lean();
    const nameById = new Map(ingredients.map((i) => [String(i._id), i.name]));
    res.json(serialize(recipes).map((r: Record<string, unknown>) => ({
      ...r,
      ingredientName: nameById.get(String(r.ingredientId)) ?? null,
    })));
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
    });
    res.status(201).json(serialize(recipe));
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