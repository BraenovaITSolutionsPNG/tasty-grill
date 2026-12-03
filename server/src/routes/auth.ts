import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { UserModel, StaffModel, BusinessModel, RestaurantModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, signToken } from '../middleware/auth.js';
import { provisionTenant } from '../services/provisioning.js';
import { serialize } from '../utils/serialize.js';
import { PLANS, type PlanName } from '../models/enums.js';

export const authRouter = Router();

// POST /api/auth/signup
authRouter.post(
  '/signup',
  asyncHandler(async (req, res) => {
    const fullName = String(req.body.fullName ?? req.body.full_name ?? '').trim();
    const businessName = String(req.body.businessName ?? req.body.business_name ?? '').trim();
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');
    const plan = String(req.body.plan ?? 'starter').toLowerCase() as PlanName;
    const cycle = String(req.body.cycle ?? 'monthly').toLowerCase();

    if (!email || !password || !fullName) {
      throw new ApiError(400, 'Full name, email and password are required.');
    }
    if (password.length < 8) {
      throw new ApiError(400, 'Password must be at least 8 characters long.');
    }
    const safePlan: PlanName = PLANS.includes(plan) ? plan : 'starter';

    const existing = await UserModel.findOne({ email });
    if (existing) throw new ApiError(409, 'An account with that email already exists.');

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await UserModel.create({
      email,
      passwordHash,
      fullName,
      isPlatformAdmin: false,
    });

    await provisionTenant({
      userId: String(user._id),
      email,
      fullName,
      businessName: businessName || `${fullName}'s Cafe`,
      plan: safePlan,
    });

    const token = signToken({
      id: String(user._id),
      email: user.email,
      fullName: user.fullName ?? null,
      isPlatformAdmin: user.isPlatformAdmin,
    });

    res.status(201).json({
      token,
      user: serialize(user),
      // New businesses start inactive until an admin approves their first payment.
      requiresActivation: true,
      next: '/subscription',
      billingCycle: cycle === 'annual' ? 'annual' : 'monthly',
    });
  }),
);

// POST /api/auth/login
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');
    if (!email || !password) throw new ApiError(400, 'Email and password are required.');

    const user = await UserModel.findOne({ email });
    if (!user) throw new ApiError(401, 'Invalid email or password.');

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new ApiError(401, 'Invalid email or password.');

    const token = signToken({
      id: String(user._id),
      email: user.email,
      fullName: user.fullName ?? null,
      isPlatformAdmin: user.isPlatformAdmin,
    });

    // Determine activation state from the user's business.
    const staff = await StaffModel.findOne({ userId: user._id, role: 'owner' }).lean();
    let requiresActivation = false;
    let business = null;
    if (staff) {
      const restaurant = await RestaurantModel.findById(staff.restaurantId).lean();
      if (restaurant) {
        business = await BusinessModel.findById(restaurant.businessId).lean();
        requiresActivation = !!business && !business.isActive;
      }
    }

    res.json({
      token,
      user: serialize(user),
      requiresActivation,
      next: requiresActivation ? '/subscription' : '/dashboard',
      business: business ? serialize(business) : null,
    });
  }),
);

// GET /api/auth/me — returns the current user plus restaurant memberships.
authRouter.get(
  '/me',
  requireAuth,
  loadUser,
  asyncHandler(async (req, res) => {
    const memberships = await StaffModel.find({ userId: req.authUser!.id, isActive: true }).lean();
    const restaurants = [];
    for (const m of memberships) {
      const restaurant = await RestaurantModel.findById(m.restaurantId).lean();
      if (!restaurant) continue;
      const business = await BusinessModel.findById(restaurant.businessId).lean();
      restaurants.push({
        restaurant: serialize(restaurant),
        role: m.role,
        business: business ? serialize(business) : null,
      });
    }
    res.json({ user: req.authUser, restaurants });
  }),
);