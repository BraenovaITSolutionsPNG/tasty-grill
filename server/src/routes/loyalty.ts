import { Router } from 'express';
import { CustomerModel, LoyaltyTransactionModel, RewardModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const loyaltyRouter = Router();
loyaltyRouter.use(requireAuth, loadUser, resolveTenant);

// Customers
loyaltyRouter.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const items = await CustomerModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ loyaltyPoints: -1 })
      .lean();
    res.json(serialize(items));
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
      birthday: req.body.birthday ?? null,
      notes: req.body.notes ?? null,
    });
    res.status(201).json(serialize(customer));
  }),
);

loyaltyRouter.put(
  '/customers/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['name', 'phone', 'email', 'birthday', 'notes'] as const) {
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

loyaltyRouter.delete(
  '/customers/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const customer = await CustomerModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!customer) throw new ApiError(404, 'Customer not found');
    await LoyaltyTransactionModel.deleteMany({ customerId: customer._id, restaurantId: req.tenant!.restaurantId });
    res.json({ ok: true });
  }),
);

// All transactions (for summary totals)
loyaltyRouter.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const items = await LoyaltyTransactionModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ createdAt: -1 })
      .lean();
    res.json(serialize(items));
  }),
);

// Transaction history
loyaltyRouter.get(
  '/customers/:id/transactions',
  asyncHandler(async (req, res) => {
    const items = await LoyaltyTransactionModel.find({
      customerId: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json(serialize(items));
  }),
);

// Award / redeem
loyaltyRouter.post(
  '/award',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const customerId = String(req.body.customerId ?? '');
    const points = Number(req.body.points);
    if (!customerId) throw new ApiError(400, 'customerId is required');
    if (!Number.isInteger(points) || points <= 0) throw new ApiError(400, 'Points must be a positive integer');
    const expiresAt = new Date();
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
    const customer = await CustomerModel.findOneAndUpdate(
      { _id: customerId, restaurantId: req.tenant!.restaurantId },
      { $inc: { loyaltyPoints: points } },
      { new: true },
    ).lean();
    if (!customer) throw new ApiError(404, 'Customer not found');
    await LoyaltyTransactionModel.create({
      restaurantId: req.tenant!.restaurantId,
      customerId: customer._id,
      type: 'earned',
      points,
      balanceAfter: customer.loyaltyPoints,
      description: req.body.description ?? null,
      expiresAt,
      createdBy: req.authUser!.id,
    });
    res.json(serialize(customer));
  }),
);

loyaltyRouter.post(
  '/redeem',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const customerId = String(req.body.customerId ?? '');
    const points = Number(req.body.points);
    if (!customerId) throw new ApiError(400, 'customerId is required');
    if (!Number.isInteger(points) || points <= 0) throw new ApiError(400, 'Points must be a positive integer');
    const customer = await CustomerModel.findOneAndUpdate(
      { _id: customerId, restaurantId: req.tenant!.restaurantId, loyaltyPoints: { $gte: points } },
      { $inc: { loyaltyPoints: -points } },
      { new: true },
    ).lean();
    if (!customer) throw new ApiError(400, 'Insufficient points');
    await LoyaltyTransactionModel.create({
      restaurantId: req.tenant!.restaurantId,
      customerId: customer._id,
      type: 'redeemed',
      points: -points,
      balanceAfter: customer.loyaltyPoints,
      description: req.body.description ?? null,
      createdBy: req.authUser!.id,
    });
    res.json(serialize(customer));
  }),
);

// Rewards catalog
loyaltyRouter.get(
  '/rewards',
  asyncHandler(async (req, res) => {
    const items = await RewardModel.find({ restaurantId: req.tenant!.restaurantId }).sort({ points: 1 }).lean();
    res.json(serialize(items));
  }),
);

loyaltyRouter.post(
  '/rewards',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    const points = Number(req.body.points);
    if (!name) throw new ApiError(400, 'Reward name is required');
    if (!(points > 0)) throw new ApiError(400, 'Points must be greater than zero');
    const reward = await RewardModel.create({
      restaurantId: req.tenant!.restaurantId,
      name,
      points,
      description: req.body.description ?? null,
    });
    res.status(201).json(serialize(reward));
  }),
);

loyaltyRouter.delete(
  '/rewards/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    await RewardModel.findOneAndDelete({ _id: req.params.id, restaurantId: req.tenant!.restaurantId });
    res.json({ ok: true });
  }),
);