import { Router } from 'express';
import { OrderModel } from '../models/index.js';
import { asyncHandler } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';
import { advanceKitchen, bumpItem, toggleRush, voidKitchenOrder } from '../services/orders.js';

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
    // Only kitchen-prep items appear on the display; orders with no such items are hidden.
    const kitchenOrders = orders
      .map((o) => ({ ...o, items: (o.items ?? []).filter((i) => i.needsKitchen !== false) }))
      .filter((o) => o.items.length > 0);
    res.json(serialize(kitchenOrders));
  }),
);

// POST /api/kitchen/:id/advance — { action: preparing|ready|served|recall }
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

// POST /api/kitchen/:id/void — cancel a mistaken kitchen order
kitchenRouter.post(
  '/:id/void',
  asyncHandler(async (req, res) => {
    const order = await voidKitchenOrder(
      req.params.id,
      req.tenant!.restaurantId,
      req.tenant!.role,
    );
    res.json(serialize(order));
  }),
);

// POST /api/kitchen/:id/items/:itemId/ready — mark a single item ready
kitchenRouter.post(
  '/:id/items/:itemId/ready',
  asyncHandler(async (req, res) => {
    const order = await bumpItem(
      req.params.id,
      req.tenant!.restaurantId,
      req.params.itemId,
      req.tenant!.role,
    );
    res.json(serialize(order));
  }),
);

// POST /api/kitchen/:id/rush — { isRush: boolean }
kitchenRouter.post(
  '/:id/rush',
  asyncHandler(async (req, res) => {
    const order = await toggleRush(
      req.params.id,
      req.tenant!.restaurantId,
      req.body.isRush === true,
      req.tenant!.role,
    );
    res.json(serialize(order));
  }),
);