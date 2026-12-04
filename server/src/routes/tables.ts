import { Router } from 'express';
import { DiningTableModel, OrderModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const tablesRouter = Router();
tablesRouter.use(requireAuth, loadUser, resolveTenant);

const ACTIVE = ['open', 'sent_to_kitchen', 'preparing', 'ready'];

// GET /api/tables — includes the current active order per table
tablesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const [tables, activeOrders] = await Promise.all([
      DiningTableModel.find({ restaurantId }).sort({ label: 1 }).lean(),
      OrderModel.find({ restaurantId, tableId: { $ne: null }, status: { $in: ACTIVE } })
        .select({ tableId: 1, orderNumber: 1, status: 1, total: 1, createdAt: 1 })
        .lean(),
    ]);
    const byTable = new Map<string, (typeof activeOrders)[number]>();
    for (const o of activeOrders) {
      const key = String(o.tableId);
      if (!byTable.has(key)) byTable.set(key, o);
    }
    const result = tables.map((t) => {
      const active = byTable.get(String(t._id));
      return { ...serialize(t), activeOrder: active ? serialize(active) : null };
    });
    res.json(result);
  }),
);

// POST /api/tables
tablesRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const label = String(req.body.label ?? '').trim();
    if (!label) throw new ApiError(400, 'Table label is required');
    const status = req.body.status ?? 'available';
    const table = await DiningTableModel.create({
      restaurantId: req.tenant!.restaurantId,
      label,
      status,
      capacity: Number(req.body.capacity ?? 4),
      guests: Number(req.body.guests ?? 0),
      positionX: Number(req.body.positionX ?? 0),
      positionY: Number(req.body.positionY ?? 0),
      statusHistory: [{ status, at: new Date(), by: req.authUser!.id }],
    });
    res.status(201).json(serialize(table));
  }),
);

// PUT /api/tables/:id
tablesRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const current = await DiningTableModel.findOne({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!current) throw new ApiError(404, 'Table not found');

    const update: Record<string, unknown> = {};
    for (const key of ['label', 'status', 'capacity', 'guests', 'positionX', 'positionY'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    if (req.body.status !== undefined && req.body.status !== current.status) {
      const history = [...(current.statusHistory ?? []), { status: req.body.status, at: new Date(), by: req.authUser!.id }];
      update.statusHistory = history.slice(-20);
    }

    const table = await DiningTableModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    res.json(serialize(table));
  }),
);

// DELETE /api/tables/:id
tablesRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const table = await DiningTableModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!table) throw new ApiError(404, 'Table not found');
    res.json({ ok: true });
  }),
);