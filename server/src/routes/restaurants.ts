import { Router } from 'express';
import { RestaurantModel, BusinessModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const restaurantsRouter = Router();
restaurantsRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/restaurants/current — restaurant + business + plan
restaurantsRouter.get(
  '/current',
  asyncHandler(async (req, res) => {
    const restaurant = await RestaurantModel.findById(req.tenant!.restaurantId).lean();
    if (!restaurant) throw new ApiError(404, 'Restaurant not found');
    const business = await BusinessModel.findById(restaurant.businessId).lean();
    res.json({ restaurant: serialize(restaurant), business: business ? serialize(business) : null });
  }),
);

// PUT /api/restaurants/current — settings (name/address/tax/loyalty/online)
restaurantsRouter.put(
  '/current',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of [
      'name',
      'legalName',
      'taxId',
      'address',
      'logoUrl',
      'faviconUrl',
      'coverImageUrl',
      'accentColor',
      'receiptHeader',
      'receiptFooter',
      'loyaltyEnabled',
      'loyaltyPointsPerKina',
      'loyaltyKinaPerPoint',
      'loyaltyMinPointsRedeem',
      'onlineOrderingEnabled',
      'onlineOrderOpen',
      'onlineMinOrder',
      'onlineDeliveryFee',
      'onlineBusinessHours',
    ] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    if (req.body.taxRate !== undefined) update.taxRate = Number(req.body.taxRate);
    const restaurant = await RestaurantModel.findOneAndUpdate(
      { _id: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!restaurant) throw new ApiError(404, 'Restaurant not found');
    res.json(serialize(restaurant));
  }),
);