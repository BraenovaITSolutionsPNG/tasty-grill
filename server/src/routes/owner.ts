import { Router } from 'express';
import { RestaurantModel, BusinessModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const ownerRouter = Router();
ownerRouter.use(requireAuth, loadUser, resolveTenant, requireRole('owner'));

// GET /api/owner/overview — business, plan, usage
ownerRouter.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const restaurant = await RestaurantModel.findById(req.tenant!.restaurantId).lean();
    if (!restaurant) throw new ApiError(404, 'Restaurant not found');
    const business = await BusinessModel.findById(restaurant.businessId).lean();
    if (!business) throw new ApiError(404, 'Business not found');
    const plan = (business.plan as string) ?? 'starter';
    const periodEnd = business.currentPeriodEnd ? new Date(business.currentPeriodEnd) : null;
    const daysRemaining = periodEnd ? Math.max(0, Math.ceil((periodEnd.getTime() - Date.now()) / 86400000)) : null;
    res.json({
      business: serialize(business),
      restaurant: serialize(restaurant),
      plan,
      billingCycle: business.billingCycle,
      periodEnd: business.currentPeriodEnd,
      daysRemaining,
      // usage is derived client-side from dashboard; placeholder for future server-side limits
    });
  }),
);

// PUT /api/owner/business — update business name (plan/billing are platform-managed)
ownerRouter.put(
  '/business',
  asyncHandler(async (req, res) => {
    const restaurant = await RestaurantModel.findById(req.tenant!.restaurantId).lean();
    if (!restaurant) throw new ApiError(404, 'Restaurant not found');
    const update: Record<string, unknown> = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) throw new ApiError(400, 'Business name is required');
      update.name = name;
    }
    if (Object.keys(update).length === 0) throw new ApiError(400, 'No changes provided');
    const business = await BusinessModel.findByIdAndUpdate(restaurant.businessId, { $set: update }, { new: true }).lean();
    res.json(serialize(business));
  }),
);

export default ownerRouter;