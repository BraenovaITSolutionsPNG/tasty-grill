import { Router } from 'express';
import { CategoryModel, ProductModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const categoriesRouter = Router();
categoriesRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/categories
categoriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const categories = await CategoryModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ sortOrder: 1 })
      .lean();
    res.json(serialize(categories));
  }),
);

// POST /api/categories
categoriesRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    if (!name) throw new ApiError(400, 'Category name is required');
    const sortOrder = Number(req.body.sortOrder ?? 0);
    const category = await CategoryModel.create({
      restaurantId: req.tenant!.restaurantId,
      name,
      sortOrder,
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
    if (req.body.sortOrder !== undefined) update.sortOrder = Number(req.body.sortOrder);
    const category = await CategoryModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!category) throw new ApiError(404, 'Category not found');
    res.json(serialize(category));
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