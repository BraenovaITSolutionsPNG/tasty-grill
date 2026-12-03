import { Router } from 'express';
import { ReservationModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const reservationsRouter = Router();
reservationsRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/reservations?date=YYYY-MM-DD
reservationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { restaurantId: req.tenant!.restaurantId };
    if (req.query.date) filter.reservationDate = req.query.date;
    const items = await ReservationModel.find(filter)
      .sort({ reservationDate: 1, reservationTime: 1 })
      .lean();
    res.json(serialize(items));
  }),
);

reservationsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const customerName = String(req.body.customerName ?? '').trim();
    if (!customerName) throw new ApiError(400, 'Customer name is required');
    const item = await ReservationModel.create({
      restaurantId: req.tenant!.restaurantId,
      tableId: req.body.tableId ?? null,
      customerName,
      customerPhone: req.body.customerPhone ?? null,
      customerEmail: req.body.customerEmail ?? null,
      partySize: Number(req.body.partySize ?? 2),
      reservationDate: req.body.reservationDate,
      reservationTime: req.body.reservationTime,
      durationMinutes: Number(req.body.durationMinutes ?? 90),
      status: req.body.status ?? 'pending',
      notes: req.body.notes ?? null,
      createdBy: req.authUser!.id,
    });
    res.status(201).json(serialize(item));
  }),
);

reservationsRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['tableId', 'customerName', 'customerPhone', 'customerEmail', 'partySize', 'reservationDate', 'reservationTime', 'durationMinutes', 'status', 'notes'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const item = await ReservationModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!item) throw new ApiError(404, 'Reservation not found');
    res.json(serialize(item));
  }),
);

reservationsRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    await ReservationModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    });
    res.json({ ok: true });
  }),
);