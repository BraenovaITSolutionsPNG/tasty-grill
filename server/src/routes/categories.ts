import { Router } from 'express';
import { CategoryModel, ProductModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const categoriesRouter = Router();
categoriesRouter.use(requireAuth, loadUser, resolveTenant);

const OID = /^[0-9a-fA-F]{24}$/;
function idOrNull(value: unknown): string | null {
  return typeof value === 'string' && OID.test(value) ? value : null;
}

// GET /api/categories — includes productCount per category
categoriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const [categories, products] = await Promise.all([
      CategoryModel.find({ restaurantId }).sort({ sortOrder: 1, name: 1 }).lean(),
      ProductModel.find({ restaurantId }).select({ categoryId: 1 }).lean(),
    ]);
    const counts = new Map<string, number>();
    for (const p of products) {
      if (!p.categoryId) continue;
      const key = String(p.categoryId);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const result = categories.map((c) => ({ ...serialize(c), productCount: counts.get(String(c._id)) ?? 0 }));
    res.json(result);
  }),
);

// POST /api/categories
categoriesRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    if (!name) throw new ApiError(400, 'Category name is required');
    const category = await CategoryModel.create({
      restaurantId: req.tenant!.restaurantId,
      name,
      description: req.body.description ?? null,
      imageUrl: req.body.imageUrl ?? null,
      color: req.body.color ?? null,
      isActive: req.body.isActive ?? true,
      parentId: idOrNull(req.body.parentId),
      sortOrder: Number(req.body.sortOrder ?? 0),
    });
    res.status(201).json(serialize(category));
  }),
);

// PUT /api/categories/:id
categoriesRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    if (req.body.name !== undefined) update.name = String(req.body.name).trim();
    for (const key of ['description', 'imageUrl', 'color', 'isActive'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    if (req.body.sortOrder !== undefined) update.sortOrder = Number(req.body.sortOrder);
    if (req.body.parentId !== undefined) update.parentId = idOrNull(req.body.parentId);
    const category = await CategoryModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!category) throw new ApiError(404, 'Category not found');
    res.json(serialize(category));
  }),
);

// POST /api/categories/:id/assign — bulk assign products to this category
categoriesRouter.post(
  '/:id/assign',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const category = await CategoryModel.findOne({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!category) throw new ApiError(404, 'Category not found');
    const ids = Array.isArray(req.body.productIds) ? req.body.productIds.filter((x: unknown) => typeof x === 'string' && OID.test(x)) : [];
    if (ids.length) {
      await ProductModel.updateMany(
        { _id: { $in: ids }, restaurantId: req.tenant!.restaurantId },
        { $set: { categoryId: category._id } },
      );
    }
    res.json({ ok: true, assigned: ids.length });
  }),
);

// DELETE /api/categories/:id — products keep their categoryId nulled out.
categoriesRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const category = await CategoryModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!category) throw new ApiError(404, 'Category not found');
    await ProductModel.updateMany(
      { categoryId: category._id, restaurantId: req.tenant!.restaurantId },
      { $set: { categoryId: null } },
    );
    res.json({ ok: true });
  }),
);