import { Router } from 'express';
import { PromotionModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { requirePlan } from '../middleware/plan.js';
import { serialize } from '../utils/serialize.js';

export const promotionsRouter = Router();
promotionsRouter.use(requireAuth, loadUser, resolveTenant, requirePlan('/promotions'));

promotionsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await PromotionModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ sortOrder: 1 })
      .lean();
    res.json(serialize(items));
  }),
);

promotionsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const title = String(req.body.title ?? '').trim();
    if (!title) throw new ApiError(400, 'Title is required');
    const item = await PromotionModel.create({
      restaurantId: req.tenant!.restaurantId,
      title,
      subtitle: req.body.subtitle ?? null,
      imageUrl: req.body.imageUrl ?? null,
      sortOrder: Number(req.body.sortOrder ?? 0),
      isActive: req.body.isActive ?? true,
    });
    res.status(201).json(serialize(item));
  }),
);

promotionsRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['title', 'subtitle', 'imageUrl', 'sortOrder', 'isActive'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const item = await PromotionModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!item) throw new ApiError(404, 'Promotion not found');
    res.json(serialize(item));
  }),
);

promotionsRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    await PromotionModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    });
    res.json({ ok: true });
  }),
);