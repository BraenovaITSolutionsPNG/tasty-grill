import { Router } from 'express';
import { ReservationModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const reservationsRouter = Router();
reservationsRouter.use(requireAuth, loadUser, resolveTenant);

const ACTIVE = ['pending', 'confirmed', 'seated'];

function toMin(t: string): number {
  const [h, m] = String(t).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

async function hasConflict(
  restaurantId: string,
  tableId: string,
  date: string,
  time: string,
  duration: number,
  excludeId?: string,
): Promise<boolean> {
  const list = await ReservationModel.find({
    restaurantId,
    tableId,
    reservationDate: date,
    status: { $in: ACTIVE },
  }).lean();
  const start = toMin(time);
  const end = start + duration;
  return list.some((r) => {
    if (excludeId && String(r._id) === excludeId) return false;
    const rs = toMin(r.reservationTime);
    const re = rs + (r.durationMinutes || 90);
    return start < re && rs < end;
  });
}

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

// POST /api/reservations
reservationsRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const customerName = String(req.body.customerName ?? '').trim();
    if (!customerName) throw new ApiError(400, 'Customer name is required');
    const restaurantId = req.tenant!.restaurantId;
    const tableId = req.body.tableId ?? null;
    const date = req.body.reservationDate;
    const time = req.body.reservationTime;
    const duration = Number(req.body.durationMinutes ?? 90);
    const status = req.body.status ?? 'pending';
    if (tableId && ACTIVE.includes(status) && await hasConflict(restaurantId, String(tableId), date, time, duration)) {
      throw new ApiError(409, 'That table is already booked for this time');
    }
    const item = await ReservationModel.create({
      restaurantId,
      tableId,
      customerName,
      customerPhone: req.body.customerPhone ?? null,
      customerEmail: req.body.customerEmail ?? null,
      partySize: Number(req.body.partySize ?? 2),
      reservationDate: date,
      reservationTime: time,
      durationMinutes: duration,
      status,
      notes: req.body.notes ?? null,
      deposit: Number(req.body.deposit ?? 0),
      createdBy: req.authUser!.id,
    });
    res.status(201).json(serialize(item));
  }),
);

// PUT /api/reservations/:id
reservationsRouter.put(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const current = await ReservationModel.findOne({ _id: req.params.id, restaurantId: req.tenant!.restaurantId }).lean();
    if (!current) throw new ApiError(404, 'Reservation not found');
    const update: Record<string, unknown> = {};
    for (const key of ['tableId', 'customerName', 'customerPhone', 'customerEmail', 'partySize', 'reservationDate', 'reservationTime', 'durationMinutes', 'status', 'notes', 'deposit'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const tableId = (update.tableId ?? current.tableId) as string | null;
    const date = (update.reservationDate ?? current.reservationDate) as string;
    const time = (update.reservationTime ?? current.reservationTime) as string;
    const duration = Number(update.durationMinutes ?? current.durationMinutes ?? 90);
    const status = (update.status ?? current.status) as string;
    if (tableId && ACTIVE.includes(status) && await hasConflict(req.tenant!.restaurantId, String(tableId), date, time, duration, req.params.id)) {
      throw new ApiError(409, 'That table is already booked for this time');
    }
    const item = await ReservationModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    res.json(serialize(item));
  }),
);

// DELETE /api/reservations/:id
reservationsRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    await ReservationModel.findOneAndDelete({ _id: req.params.id, restaurantId: req.tenant!.restaurantId });
    res.json({ ok: true });
  }),
);