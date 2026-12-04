import { Router } from 'express';
import { ProductModel, RecipeModel, IngredientModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const productsRouter = Router();
productsRouter.use(requireAuth, loadUser, resolveTenant);

const OID = /^[0-9a-fA-F]{24}$/;
function categoryIdOrNull(value: unknown): string | null {
  return typeof value === 'string' && OID.test(value) ? value : null;
}

// GET /api/products — optional ?categoryId=, ?active=true, ?search=
productsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const filter: Record<string, unknown> = { restaurantId };
    if (req.query.categoryId) filter.categoryId = req.query.categoryId;
    if (req.query.active === 'true') filter.isActive = true;

    const [products, recipes, ingredients] = await Promise.all([
      ProductModel.find(filter).sort({ sortOrder: 1, name: 1 }).lean(),
      RecipeModel.find({ restaurantId }).select({ productId: 1, ingredientId: 1, quantityRequired: 1 }).lean(),
      IngredientModel.find({ restaurantId }).select({ unitCost: 1, currentStock: 1 }).lean(),
    ]);

    const ingById = new Map(ingredients.map((i) => [String(i._id), i]));
    const byProduct = new Map<string, { ingredientId: string; qty: number }[]>();
    for (const r of recipes) {
      const key = String(r.productId);
      const list = byProduct.get(key) ?? [];
      list.push({ ingredientId: String(r.ingredientId), qty: r.quantityRequired });
      byProduct.set(key, list);
    }

    const q = String(req.query.search ?? '').trim().toLowerCase();
    const enriched = products
      .map((p) => {
        const recipe = byProduct.get(String(p._id)) ?? [];
        const computedCost = recipe.reduce((s, r) => s + r.qty * Number(ingById.get(r.ingredientId)?.unitCost ?? 0), 0);
        const cost = Number(p.cost ?? 0) > 0 ? Number(p.cost) : Math.round(computedCost * 100) / 100;
        const price = Number(p.price ?? 0);
        const margin = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;
        const available = recipe.length === 0 ? true : recipe.every((r) => Number(ingById.get(r.ingredientId)?.currentStock ?? 0) >= r.qty);
        return {
          ...serialize(p),
          computedCost: Math.round(computedCost * 100) / 100,
          margin,
          available,
        };
      })
      .filter((p) => !q || String(p.name).toLowerCase().includes(q) || String(p.sku ?? '').toLowerCase().includes(q));

    res.json(enriched);
  }),
);

// POST /api/products
productsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    const price = Number(req.body.price);
    if (!name) throw new ApiError(400, 'Product name is required');
    if (!(price >= 0)) throw new ApiError(400, 'Price must be zero or greater');
    const product = await ProductModel.create({
      restaurantId: req.tenant!.restaurantId,
      categoryId: categoryIdOrNull(req.body.categoryId),
      name,
      sku: req.body.sku ?? null,
      price,
      cost: Number(req.body.cost ?? 0),
      imageUrl: req.body.imageUrl ?? null,
      ingredients: req.body.ingredients ?? null,
      prepTime: Number(req.body.prepTime ?? 0),
      isActive: req.body.isActive ?? true,
      needsKitchen: req.body.needsKitchen ?? true,
      sortOrder: Number(req.body.sortOrder ?? 0),
      variants: Array.isArray(req.body.variants) ? req.body.variants : [],
    });
    res.status(201).json(serialize(product));
  }),
);

// PUT /api/products/:id
productsRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['name', 'sku', 'imageUrl', 'ingredients', 'isActive', 'needsKitchen', 'sortOrder', 'variants'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    if (req.body.categoryId !== undefined) update.categoryId = categoryIdOrNull(req.body.categoryId);
    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (!(price >= 0)) throw new ApiError(400, 'Price must be zero or greater');
      update.price = price;
    }
    if (req.body.cost !== undefined) update.cost = Number(req.body.cost);
    if (req.body.prepTime !== undefined) update.prepTime = Number(req.body.prepTime);
    const product = await ProductModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!product) throw new ApiError(404, 'Product not found');
    res.json(serialize(product));
  }),
);

// DELETE /api/products/:id
productsRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!product) throw new ApiError(404, 'Product not found');
    res.json({ ok: true });
  }),
);