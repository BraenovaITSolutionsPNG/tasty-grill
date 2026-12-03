import { Router } from 'express';
import { ProductModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const productsRouter = Router();
productsRouter.use(requireAuth, loadUser, resolveTenant);

const OID = /^[0-9a-fA-F]{24}$/;
// Coerces a possibly-empty/invalid categoryId to a valid ObjectId string or null.
function categoryIdOrNull(value: unknown): string | null {
  return typeof value === 'string' && OID.test(value) ? value : null;
}

// GET /api/products — optional ?categoryId= and ?active=true filters
productsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { restaurantId: req.tenant!.restaurantId };
    if (req.query.categoryId) filter.categoryId = req.query.categoryId;
    if (req.query.active === 'true') filter.isActive = true;
    const products = await ProductModel.find(filter).sort({ sortOrder: 1 }).lean();
    res.json(serialize(products));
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
      price,
      imageUrl: req.body.imageUrl ?? null,
      ingredients: req.body.ingredients ?? null,
      prepTime: Number(req.body.prepTime ?? 0),
      isActive: req.body.isActive ?? true,
      sortOrder: Number(req.body.sortOrder ?? 0),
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
    for (const key of ['name', 'imageUrl', 'ingredients', 'isActive', 'sortOrder'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    if (req.body.categoryId !== undefined) update.categoryId = categoryIdOrNull(req.body.categoryId);
    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (!(price >= 0)) throw new ApiError(400, 'Price must be zero or greater');
      update.price = price;
    }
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