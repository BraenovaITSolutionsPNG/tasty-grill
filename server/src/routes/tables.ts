import { Router } from 'express';
import { DiningTableModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const tablesRouter = Router();
tablesRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/tables
tablesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const tables = await DiningTableModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ label: 1 })
      .lean();
    res.json(serialize(tables));
  }),
);

// POST /api/tables
tablesRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const label = String(req.body.label ?? '').trim();
    if (!label) throw new ApiError(400, 'Table label is required');
    const table = await DiningTableModel.create({
      restaurantId: req.tenant!.restaurantId,
      label,
      status: req.body.status ?? 'available',
      capacity: Number(req.body.capacity ?? 4),
      positionX: Number(req.body.positionX ?? 0),
      positionY: Number(req.body.positionY ?? 0),
    });
    res.status(201).json(serialize(table));
  }),
);

// PUT /api/tables/:id
tablesRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['label', 'status', 'capacity', 'positionX', 'positionY'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const table = await DiningTableModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!table) throw new ApiError(404, 'Table not found');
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