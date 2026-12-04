import { Router } from 'express';
import { ShiftModel, ShiftScheduleModel, StaffModel, UserModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const shiftsRouter = Router();
shiftsRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/shifts — recent shifts with staff names
shiftsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const shifts = await ShiftModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ clockIn: -1 })
      .limit(300)
      .lean();
    const staffIds = [...new Set(shifts.map((s) => String(s.staffId)))];
    const staff = await StaffModel.find({ _id: { $in: staffIds } }).lean();
    const userIds = [...new Set(staff.map((s) => String(s.userId)))];
    const users = userIds.length ? await UserModel.find({ _id: { $in: userIds } }).select({ fullName: 1, email: 1 }).lean() : [];
    const userName = new Map(users.map((u) => [String(u._id), u.fullName || u.email]));
    const staffById = new Map(staff.map((s) => [String(s._id), s]));
    const result = shifts.map((s) => {
      const member = staffById.get(String(s.staffId));
      const name = member ? userName.get(String(member.userId)) ?? null : null;
      return { ...serialize(s), staffName: name, staffRole: member?.role ?? null };
    });
    res.json(result);
  }),
);

// DELETE /api/shifts/:id
shiftsRouter.delete(
  '/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    await ShiftModel.findOneAndDelete({ _id: req.params.id, restaurantId: req.tenant!.restaurantId });
    res.json({ ok: true });
  }),
);

// POST /api/shifts/clock-in — { staffId, scheduledShiftId? }
shiftsRouter.post(
  '/clock-in',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const staffId = String(req.body.staffId ?? '');
    if (!staffId) throw new ApiError(400, 'staffId is required');
    const open = await ShiftModel.findOne({
      restaurantId: req.tenant!.restaurantId,
      staffId,
      clockOut: null,
    }).lean();
    if (open) throw new ApiError(409, 'Staff member is already clocked in');
    const shift = await ShiftModel.create({
      restaurantId: req.tenant!.restaurantId,
      staffId,
      scheduledShiftId: req.body.scheduledShiftId ?? null,
    });
    res.status(201).json(serialize(shift));
  }),
);

// POST /api/shifts/clock-out — { shiftId }
shiftsRouter.post(
  '/clock-out',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const shiftId = String(req.body.shiftId ?? '');
    const shift = await ShiftModel.findOneAndUpdate(
      { _id: shiftId, restaurantId: req.tenant!.restaurantId, clockOut: null },
      { $set: { clockOut: new Date() } },
      { new: true },
    ).lean();
    if (!shift) throw new ApiError(404, 'Open shift not found');
    res.json(serialize(shift));
  }),
);

// Schedules
shiftsRouter.get(
  '/schedules',
  asyncHandler(async (req, res) => {
    const items = await ShiftScheduleModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ scheduleDate: 1, startTime: 1 })
      .lean();
    const staffIds = [...new Set(items.map((s) => String(s.staffId)))];
    const staff = staffIds.length ? await StaffModel.find({ _id: { $in: staffIds } }).lean() : [];
    const userIds = [...new Set(staff.map((s) => String(s.userId)))];
    const users = userIds.length ? await UserModel.find({ _id: { $in: userIds } }).select({ fullName: 1, email: 1 }).lean() : [];
    const userName = new Map(users.map((u) => [String(u._id), u.fullName || u.email]));
    const staffById = new Map(staff.map((s) => [String(s._id), s]));
    const result = items.map((s) => {
      const member = staffById.get(String(s.staffId));
      const name = member ? userName.get(String(member.userId)) ?? null : null;
      return { ...serialize(s), staffName: name };
    });
    res.json(result);
  }),
);

shiftsRouter.post(
  '/schedules',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const userId = String(req.body.staffId ?? '');
    const member = await StaffModel.findOne({ userId, restaurantId: req.tenant!.restaurantId }).lean();
    if (!member) throw new ApiError(400, 'Staff member not found');
    const item = await ShiftScheduleModel.create({
      restaurantId: req.tenant!.restaurantId,
      staffId: member._id,
      scheduleDate: req.body.scheduleDate,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      notes: req.body.notes ?? '',
      createdBy: req.authUser!.id,
    });
    const user = await UserModel.findById(member.userId).select({ fullName: 1, email: 1 }).lean();
    res.status(201).json({ ...serialize(item), staffName: user?.fullName || user?.email || null });
  }),
);

shiftsRouter.delete(
  '/schedules/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    await ShiftScheduleModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    });
    res.json({ ok: true });
  }),
);