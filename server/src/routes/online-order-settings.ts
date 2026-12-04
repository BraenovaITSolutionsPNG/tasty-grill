import { Router } from 'express';
import { RestaurantModel } from '../models/index.js';
import { asyncHandler } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { requirePlan } from '../middleware/plan.js';
import { serialize } from '../utils/serialize.js';

export const onlineOrderSettingsRouter = Router();
onlineOrderSettingsRouter.use(requireAuth, loadUser, resolveTenant, requireRole('owner', 'manager'), requirePlan('/online-order-settings'));

// GET /api/online-order-settings
onlineOrderSettingsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurant = await RestaurantModel.findById(req.tenant!.restaurantId).lean();
    res.json(serialize(restaurant));
  }),
);

// PUT /api/online-order-settings — update online ordering settings
onlineOrderSettingsRouter.put(
  '/',
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['onlineOrderingEnabled', 'onlineOrderOpen', 'onlineMinOrder', 'onlineDeliveryFee', 'onlineBusinessHours', 'accentColor', 'coverImageUrl'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const restaurant = await RestaurantModel.findOneAndUpdate(
      { _id: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    res.json(serialize(restaurant));
  }),
);