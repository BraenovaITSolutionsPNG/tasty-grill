import { Router } from 'express';
import { OrderModel } from '../models/index.js';
import { asyncHandler } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';
import { advanceKitchen } from '../services/orders.js';

export const kitchenRouter = Router();
kitchenRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/kitchen — active orders grouped for the KDS board
kitchenRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const orders = await OrderModel.find({
      restaurantId: req.tenant!.restaurantId,
      status: { $in: ['open', 'sent_to_kitchen', 'preparing', 'ready'] },
    })
      .sort({ createdAt: 1 })
      .lean();
    res.json(serialize(orders));
  }),
);

// POST /api/kitchen/:id/advance — { action: preparing|ready|served }
kitchenRouter.post(
  '/:id/advance',
  asyncHandler(async (req, res) => {
    const order = await advanceKitchen(
      req.params.id,
      req.tenant!.restaurantId,
      req.tenant!.role,
      String(req.body.action ?? ''),
    );
    res.json(serialize(order));
  }),
);