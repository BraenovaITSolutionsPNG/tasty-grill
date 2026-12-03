import { Router } from 'express';
import {
  CustomerModel,
  LoyaltyTransactionModel,
  RestaurantModel,
} from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { requirePlan } from '../middleware/plan.js';
import { serialize } from '../utils/serialize.js';

export const loyaltyRouter = Router();
loyaltyRouter.use(requireAuth, loadUser, resolveTenant, requirePlan('/loyalty'));

// GET /api/loyalty/customers
loyaltyRouter.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const customers = await CustomerModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ name: 1 })
      .lean();
    res.json(serialize(customers));
  }),
);

loyaltyRouter.post(
  '/customers',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    if (!name) throw new ApiError(400, 'Customer name is required');
    const customer = await CustomerModel.create({
      restaurantId: req.tenant!.restaurantId,
      name,
      phone: req.body.phone ?? null,
      email: req.body.email ?? null,
    });
    res.status(201).json(serialize(customer));
  }),
);

loyaltyRouter.put(
  '/customers/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['name', 'phone', 'email'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const customer = await CustomerModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!customer) throw new ApiError(404, 'Customer not found');
    res.json(serialize(customer));
  }),
);

// GET /api/loyalty/transactions?customerId=
loyaltyRouter.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { restaurantId: req.tenant!.restaurantId };
    if (req.query.customerId) filter.customerId = req.query.customerId;
    const txns = await LoyaltyTransactionModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json(serialize(txns));
  }),
);

// POST /api/loyalty/award — { customerId, points, description? }
loyaltyRouter.post(
  '/award',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const customerId = String(req.body.customerId ?? '');
    const points = Math.floor(Number(req.body.points));
    if (!(points > 0)) throw new ApiError(400, 'Points must be positive');
    const customer = await CustomerModel.findOneAndUpdate(
      { _id: customerId, restaurantId: req.tenant!.restaurantId },
      { $inc: { loyaltyPoints: points } },
      { new: true },
    ).lean();
    if (!customer) throw new ApiError(404, 'Customer not found');
    await LoyaltyTransactionModel.create({
      restaurantId: req.tenant!.restaurantId,
      customerId: customer._id,
      type: 'bonus',
      points,
      balanceAfter: customer.loyaltyPoints,
      description: req.body.description ?? 'Manual bonus',
      createdBy: req.authUser!.id,
    });
    res.json(serialize(customer));
  }),
);

// POST /api/loyalty/redeem — { customerId, points }
loyaltyRouter.post(
  '/redeem',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const customerId = String(req.body.customerId ?? '');
    const points = Math.floor(Number(req.body.points));
    const restaurant = await RestaurantModel.findById(req.tenant!.restaurantId).lean();
    if (!restaurant?.loyaltyEnabled) throw new ApiError(400, 'Loyalty is not enabled');
    if (points < Number(restaurant.loyaltyMinPointsRedeem ?? 100)) {
      throw new ApiError(400, 'Not enough points to redeem');
    }
    const customer = await CustomerModel.findOneAndUpdate(
      { _id: customerId, restaurantId: req.tenant!.restaurantId, loyaltyPoints: { $gte: points } },
      { $inc: { loyaltyPoints: -points } },
      { new: true },
    ).lean();
    if (!customer) throw new ApiError(400, 'Insufficient points');
    const balance = customer.loyaltyPoints;
    await LoyaltyTransactionModel.create({
      restaurantId: req.tenant!.restaurantId,
      customerId: customer._id,
      type: 'redeemed',
      points: -points,
      balanceAfter: balance,
      description: req.body.description ?? 'Redemption',
      createdBy: req.authUser!.id,
    });
    res.json({ ok: true, balance });
  }),
);