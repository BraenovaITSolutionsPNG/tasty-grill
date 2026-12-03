import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  BusinessModel,
  RestaurantModel,
  UserModel,
  StaffModel,
  SubscriptionPaymentModel,
  MessageModel,
  PageViewModel,
  OrderModel,
} from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, requirePlatformAdmin } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';
import { PLANS, type PlanName } from '../models/enums.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, loadUser, requirePlatformAdmin);

// GET /api/admin/overview
adminRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [businessCount, activeCount, userCount, orderCount, pageViews] = await Promise.all([
      BusinessModel.countDocuments(),
      BusinessModel.countDocuments({ isActive: true }),
      UserModel.countDocuments(),
      OrderModel.countDocuments(),
      PageViewModel.countDocuments(),
    ]);
    const planBreakdown = await BusinessModel.aggregate([
      { $group: { _id: '$plan', count: { $sum: 1 } } },
    ]);
    const signupsByDay = await UserModel.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    res.json({
      businessCount,
      activeCount,
      userCount,
      orderCount,
      pageViews,
      planBreakdown: planBreakdown.map((p) => ({ plan: p._id, count: p.count })),
      signupsByDay: signupsByDay.map((d) => ({ date: d._id, count: d.count })),
    });
  }),
);

// GET /api/admin/businesses
adminRouter.get(
  '/businesses',
  asyncHandler(async (_req, res) => {
    const businesses = await BusinessModel.find().sort({ createdAt: -1 }).lean();
    const result = [];
    for (const b of businesses) {
      const owner = await UserModel.findById(b.ownerId).lean();
      const restaurants = await RestaurantModel.find({ businessId: b._id }).lean();
      result.push({
        ...serialize(b),
        ownerName: owner?.fullName ?? null,
        ownerEmail: owner?.email ?? null,
        restaurants: serialize(restaurants),
      });
    }
    res.json(result);
  }),
);

// PUT /api/admin/businesses/:id — update plan / active / billing cycle
adminRouter.put(
  '/businesses/:id',
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    if (req.body.plan !== undefined) {
      if (!PLANS.includes(req.body.plan as PlanName)) throw new ApiError(400, 'Invalid plan');
      update.plan = req.body.plan;
    }
    if (req.body.isActive !== undefined) update.isActive = req.body.isActive;
    if (req.body.billingCycle !== undefined) update.billingCycle = req.body.billingCycle;
    const business = await BusinessModel.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true },
    ).lean();
    if (!business) throw new ApiError(404, 'Business not found');
    res.json(serialize(business));
  }),
);

// DELETE /api/admin/businesses/:id
adminRouter.delete(
  '/businesses/:id',
  asyncHandler(async (req, res) => {
    const business = await BusinessModel.findByIdAndDelete(req.params.id).lean();
    if (!business) throw new ApiError(404, 'Business not found');
    const restaurants = await RestaurantModel.find({ businessId: business._id }).lean();
    const restaurantIds = restaurants.map((r) => String(r._id));
    await RestaurantModel.deleteMany({ _id: { $in: restaurantIds } });
    await StaffModel.deleteMany({ restaurantId: { $in: restaurantIds } });
    await SubscriptionPaymentModel.deleteMany({ businessId: business._id });
    res.json({ ok: true });
  }),
);

// GET /api/admin/users
adminRouter.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await UserModel.find().sort({ createdAt: -1 }).lean();
    const result = [];
    for (const u of users) {
      const memberships = await StaffModel.find({ userId: u._id, isActive: true }).lean();
      result.push({
        id: String(u._id),
        email: u.email,
        fullName: u.fullName,
        isPlatformAdmin: u.isPlatformAdmin,
        memberships: memberships.length ? `${memberships.length} restaurant(s)` : 'No restaurant access',
        createdAt: u.createdAt,
      });
    }
    res.json(result);
  }),
);

// GET /api/admin/subscriptions — subscription payment submissions
adminRouter.get(
  '/subscriptions',
  asyncHandler(async (_req, res) => {
    const payments = await SubscriptionPaymentModel.find().sort({ createdAt: -1 }).lean();
    const result = [];
    for (const p of payments) {
      const business = await BusinessModel.findById(p.businessId).lean();
      result.push({ ...serialize(p), businessName: business?.name ?? null });
    }
    res.json(result);
  }),
);

// PUT /api/admin/subscriptions/:id — approve/reject
adminRouter.put(
  '/subscriptions/:id',
  asyncHandler(async (req, res) => {
    const status = String(req.body.status ?? '');
    if (!['approved', 'rejected', 'pending'].includes(status)) throw new ApiError(400, 'Invalid status');
    const payment = await SubscriptionPaymentModel.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status,
          reviewedBy: req.authUser!.id,
          approvedAt: status === 'approved' ? new Date() : null,
        },
      },
      { new: true },
    ).lean();
    if (!payment) throw new ApiError(404, 'Subscription payment not found');
    // Approving activates the business for a billing period.
    if (status === 'approved') {
      const business = await BusinessModel.findById(payment.businessId).lean();
      if (business) {
        const cycle = business.billingCycle === 'annual' ? 'annual' : 'monthly';
        const end = new Date();
        if (cycle === 'annual') end.setFullYear(end.getFullYear() + 1);
        else end.setMonth(end.getMonth() + 1);
        await BusinessModel.updateOne(
          { _id: business._id },
          { $set: { isActive: true, currentPeriodEnd: end } },
        );
      }
    }
    res.json(serialize(payment));
  }),
);

// GET /api/admin/messages
adminRouter.get(
  '/messages',
  asyncHandler(async (_req, res) => {
    const items = await MessageModel.find().sort({ createdAt: -1 }).lean();
    res.json(serialize(items));
  }),
);

// POST /api/admin/clear-data — wipe tenant data, keep platform admins
adminRouter.post(
  '/clear-data',
  asyncHandler(async (_req, res) => {
    const keepAdminIds = (await UserModel.find({ isPlatformAdmin: true }).lean()).map((u) => String(u._id));
    await Promise.all([
      OrderModel.deleteMany({}),
      BusinessModel.deleteMany({ ownerId: { $not: { $in: keepAdminIds } } }),
      RestaurantModel.deleteMany({}),
      StaffModel.deleteMany({}),
      SubscriptionPaymentModel.deleteMany({}),
      MessageModel.deleteMany({}),
      PageViewModel.deleteMany({}),
    ]);
    res.json({ ok: true });
  }),
);

// POST /api/admin/create-admin — bootstrap the first platform admin
adminRouter.post(
  '/create-admin',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');
    const fullName = String(req.body.fullName ?? 'Admin').trim();
    if (!email || password.length < 8) throw new ApiError(400, 'Email and an 8+ char password are required');
    let user = await UserModel.findOne({ email });
    if (user) {
      user.isPlatformAdmin = true;
      if (password) user.passwordHash = await bcrypt.hash(password, 12);
      await user.save();
    } else {
      const passwordHash = await bcrypt.hash(password, 12);
      user = await UserModel.create({ email, passwordHash, fullName, isPlatformAdmin: true });
    }
    res.json(serialize(user));
  }),
);