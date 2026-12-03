import { Router } from 'express';
import {
  SubscriptionPaymentModel,
  BusinessModel,
  RestaurantModel,
  StaffModel,
} from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const subscriptionsRouter = Router();
subscriptionsRouter.use(requireAuth, loadUser);

// Resolve the signed-in owner's business.
async function myBusiness(userId: string) {
  const staff = await StaffModel.findOne({ userId, role: 'owner', isActive: true }).lean();
  if (!staff) return null;
  const restaurant = await RestaurantModel.findById(staff.restaurantId).lean();
  if (!restaurant) return null;
  return BusinessModel.findById(restaurant.businessId).lean();
}

// GET /api/subscriptions/me — current plan, status, and payment history
subscriptionsRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const business = await myBusiness(req.authUser!.id);
    if (!business) throw new ApiError(404, 'No business found for this account');
    const payments = await SubscriptionPaymentModel.find({ businessId: business._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ business: serialize(business), payments: serialize(payments) });
  }),
);

// POST /api/subscriptions/me/payments — submit a subscription payment
subscriptionsRouter.post(
  '/me/payments',
  asyncHandler(async (req, res) => {
    const business = await myBusiness(req.authUser!.id);
    if (!business) throw new ApiError(404, 'No business found for this account');
    const amount = Number(req.body.amount ?? 0);
    const method = String(req.body.method ?? '');
    if (!method) throw new ApiError(400, 'Payment method is required');
    if (!(amount > 0)) throw new ApiError(400, 'Amount must be positive');
    const payment = await SubscriptionPaymentModel.create({
      businessId: business._id,
      amount,
      method,
      bank: req.body.bank ?? null,
      reference: req.body.reference ?? null,
      proofUrl: req.body.proofUrl ?? null,
      status: 'pending',
      createdBy: req.authUser!.id,
    });
    res.status(201).json(serialize(payment));
  }),
);