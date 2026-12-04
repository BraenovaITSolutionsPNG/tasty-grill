import { Router } from 'express';
import { OrderModel, DiningTableModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';
import { createOrder, addPayment, addRefund } from '../services/orders.js';
import type { OrderType, PaymentMethod } from '../models/enums.js';

export const ordersRouter = Router();
ordersRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/orders — optional ?date=YYYY-MM-DD and ?status=
ordersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { restaurantId: req.tenant!.restaurantId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.date) {
      const day = req.query.date as string;
      const start = new Date(`${day}T00:00:00`);
      const end = new Date(`${day}T23:59:59.999`);
      filter.createdAt = { $gte: start, $lte: end };
    }
    const orders = await OrderModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json(serialize(orders));
  }),
);

// GET /api/orders/:id
ordersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await OrderModel.findOne({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!order) throw new ApiError(404, 'Order not found');
    res.json(serialize(order));
  }),
);

// POST /api/orders — create a POS order (with payment)
ordersRouter.post(
  '/',
  requireRole('owner', 'manager', 'cashier', 'waiter'),
  asyncHandler(async (req, res) => {
    const order = await createOrder({
      restaurantId: req.tenant!.restaurantId,
      createdBy: req.authUser!.id,
      items: req.body.items ?? [],
      method: req.body.method as PaymentMethod | undefined,
      orderType: (req.body.orderType ?? 'dine_in') as OrderType,
      tableId: req.body.tableId ?? null,
      source: 'pos',
      takePayment: req.body.takePayment !== false,
      customerName: req.body.customerName ?? null,
      customerPhone: req.body.customerPhone ?? null,
      customerNotes: req.body.customerNotes ?? null,
      discountType: (req.body.discountType ?? 'none') as 'none' | 'percent' | 'amount',
      discountValue: Number(req.body.discountValue ?? 0),
    });
    res.status(201).json(serialize(order));
  }),
);

// POST /api/orders/:id/payments — record an additional payment
ordersRouter.post(
  '/:id/payments',
  requireRole('owner', 'manager', 'cashier'),
  asyncHandler(async (req, res) => {
    const order = await addPayment(
      req.params.id,
      req.tenant!.restaurantId,
      req.body.method as PaymentMethod,
      Number(req.body.amount),
      req.body.reference ?? null,
    );
    res.json(serialize(order));
  }),
);

// POST /api/orders/:id/refunds — record a refund
ordersRouter.post(
  '/:id/refunds',
  requireRole('owner', 'manager', 'cashier'),
  asyncHandler(async (req, res) => {
    const order = await addRefund(
      req.params.id,
      req.tenant!.restaurantId,
      Number(req.body.amount),
      String(req.body.method ?? 'cash'),
      req.body.reason ?? null,
      req.authUser!.id,
    );
    res.json(serialize(order));
  }),
);

// PATCH /api/orders/:id/status — generic status change (cashier/manager/owner)
ordersRouter.patch(
  '/:id/status',
  requireRole('owner', 'manager', 'cashier', 'waiter'),
  asyncHandler(async (req, res) => {
    const allowed = ['open', 'sent_to_kitchen', 'preparing', 'ready', 'served', 'cancelled'];
    const status = String(req.body.status ?? '');
    if (status === 'paid') throw new ApiError(400, 'Record payment via the payments endpoint to mark an order paid');
    if (!allowed.includes(status)) throw new ApiError(400, 'Invalid status');

    const existing = await OrderModel.findOne({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!existing) throw new ApiError(404, 'Order not found');

    const order = await OrderModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: { status, updatedAt: new Date() } },
      { new: true },
    ).lean();

    // Free the table when a dine-in order is cancelled.
    if (status === 'cancelled' && existing.orderType === 'dine_in' && existing.tableId) {
      await DiningTableModel.updateOne(
        { _id: existing.tableId, restaurantId: req.tenant!.restaurantId },
        { $set: { status: 'available' } },
      );
    }
    res.json(serialize(order));
  }),
);