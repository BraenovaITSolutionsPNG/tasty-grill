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

// PUT /api/online-order-settings — { onlineOrderingEnabled }
onlineOrderSettingsRouter.put(
  '/',
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    if (req.body.onlineOrderingEnabled !== undefined) {
      update.onlineOrderingEnabled = req.body.onlineOrderingEnabled;
    }
    const restaurant = await RestaurantModel.findOneAndUpdate(
      { _id: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    res.json(serialize(restaurant));
  }),
);