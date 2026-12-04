import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { StaffModel, UserModel, RestaurantModel, BusinessModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';
import { STAFF_ROLES, type StaffRole, type PlanName } from '../models/enums.js';
import { isRoleAllowedForPlan } from '../utils/plans.js';

async function currentPlan(restaurantId: string): Promise<PlanName> {
  const restaurant = await RestaurantModel.findById(restaurantId).lean();
  const business = restaurant ? await BusinessModel.findById(restaurant.businessId).lean() : null;
  return (business?.plan as PlanName) ?? 'starter';
}

export const staffRouter = Router();
staffRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/staff
staffRouter.get(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const members = await StaffModel.find({ restaurantId: req.tenant!.restaurantId }).lean();
    const userIds = members.map((m) => String(m.userId));
    const users = await UserModel.find({ _id: { $in: userIds } }).lean();
    const userById = new Map(users.map((u) => [String(u._id), u]));
    const result = members.map((m) => {
      const u = userById.get(String(m.userId));
      return {
        id: String(m._id),
        role: m.role,
        isActive: m.isActive,
        userId: String(m.userId),
        fullName: u?.fullName ?? null,
        email: u?.email ?? null,
        lastActiveAt: m.lastActiveAt ?? null,
        roleHistory: (m.roleHistory ?? []).map((h) => ({ role: h.role, at: h.at, by: h.by ? String(h.by) : null })),
      };
    });
    res.json(result);
  }),
);

// POST /api/staff — add a member (creates a user account if new)
staffRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const fullName = String(req.body.fullName ?? req.body.full_name ?? '').trim();
    const password = String(req.body.password ?? '');
    const role = String(req.body.role ?? 'cashier') as StaffRole;

    if (!email || !fullName) throw new ApiError(400, 'Email and full name are required');
    if (!STAFF_ROLES.includes(role) || role === 'owner') throw new ApiError(400, 'Invalid role');
    if (password && password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters');
    const plan = await currentPlan(req.tenant!.restaurantId);
    if (!isRoleAllowedForPlan(role, plan)) {
      throw new ApiError(400, `The ${role} role is not available on the ${plan} plan`);
    }

    let user = await UserModel.findOne({ email });
    if (!user) {
      if (!password) throw new ApiError(400, 'A password is required for a new staff account');
      const passwordHash = await bcrypt.hash(password, 12);
      user = await UserModel.create({ email, passwordHash, fullName, isPlatformAdmin: false });
    }

    const member = await StaffModel.findOneAndUpdate(
      { restaurantId: req.tenant!.restaurantId, userId: user._id },
      { $set: { role, isActive: true } },
      { new: true, upsert: true },
    );
    res.status(201).json(serialize(member));
  }),
);

// PUT /api/staff/:id — update role / active
staffRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    if (req.body.role !== undefined) {
      const role = String(req.body.role) as StaffRole;
      if (!STAFF_ROLES.includes(role)) throw new ApiError(400, 'Invalid role');
      const plan = await currentPlan(req.tenant!.restaurantId);
      if (role !== 'owner' && !isRoleAllowedForPlan(role, plan)) {
        throw new ApiError(400, `The ${role} role is not available on the ${plan} plan`);
      }
      const current = await StaffModel.findById(req.params.id).lean();
      if (current && current.role !== role) {
        const history = [...(current.roleHistory ?? []), { role, at: new Date(), by: req.authUser!.id }];
        update.roleHistory = history.slice(-20);
      }
      update.role = role;
    }
    if (req.body.isActive !== undefined) update.isActive = req.body.isActive;
    if (req.body.fullName !== undefined) {
      await UserModel.updateOne({ _id: (await StaffModel.findById(req.params.id).lean())?.userId }, { $set: { fullName: req.body.fullName } });
    }
    if (req.body.email !== undefined) {
      await UserModel.updateOne({ _id: (await StaffModel.findById(req.params.id).lean())?.userId }, { $set: { email: String(req.body.email).trim().toLowerCase() } });
    }
    const member = await StaffModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!member) throw new ApiError(404, 'Staff member not found');
    res.json(serialize(member));
  }),
);

// DELETE /api/staff/:id
staffRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const member = await StaffModel.findOne({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!member) throw new ApiError(404, 'Staff member not found');
    if (member.role === 'owner') throw new ApiError(400, 'Cannot remove the owner');
    if (String(member.userId) === req.authUser!.id) throw new ApiError(400, 'Cannot remove yourself');
    await StaffModel.deleteOne({ _id: member._id });
    res.json({ ok: true });
  }),
);