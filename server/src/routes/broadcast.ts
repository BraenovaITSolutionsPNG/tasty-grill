import { Router } from 'express';
import { BroadcastModel, UserModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const broadcastRouter = Router();
broadcastRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/broadcasts — user-to-user broadcasts for the restaurant
broadcastRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await BroadcastModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    const senderIds = [...new Set(items.map((b) => String(b.senderId)))];
    const users = senderIds.length ? await UserModel.find({ _id: { $in: senderIds } }).select({ fullName: 1, email: 1 }).lean() : [];
    const nameById = new Map(users.map((u) => [String(u._id), u.fullName || u.email]));
    res.json(items.map((b) => ({ ...serialize(b), senderName: nameById.get(String(b.senderId)) || 'User' })));
  }),
);

// POST /api/broadcasts — any user sends a broadcast to all users in the restaurant
broadcastRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const title = String(req.body.title ?? '').trim() || 'Announcement';
    const message = String(req.body.message ?? '').trim();
    if (!message) throw new ApiError(400, 'Message is required');
    const item = await BroadcastModel.create({
      restaurantId: req.tenant!.restaurantId,
      senderId: req.authUser!.id,
      title,
      message,
    });
    res.status(201).json(serialize(item));
  }),
);

// DELETE /api/broadcasts/:id — sender or owner/manager
broadcastRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const item = await BroadcastModel.findOne({ _id: req.params.id, restaurantId: req.tenant!.restaurantId }).lean();
    if (!item) throw new ApiError(404, 'Broadcast not found');
    const role = req.tenant!.role;
    if (String(item.senderId) !== req.authUser!.id && !['owner', 'manager'].includes(role)) {
      throw new ApiError(403, 'Not allowed');
    }
    await BroadcastModel.deleteOne({ _id: item._id });
    res.json({ ok: true });
  }),
);