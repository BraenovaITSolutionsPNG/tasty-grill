import { Router } from 'express';
import { NotificationModel, MessageModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth, loadUser);

// GET /api/notifications
notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await NotificationModel.find({ userId: req.authUser!.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(serialize(items));
  }),
);

// POST /api/notifications/:id/read
notificationsRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    await NotificationModel.updateOne(
      { _id: req.params.id, userId: req.authUser!.id },
      { $set: { readAt: new Date() } },
    );
    res.json({ ok: true });
  }),
);

// GET /api/messages — restaurant messages (owner/manager) + own submissions
export const messagesRouter = Router();
messagesRouter.use(requireAuth, loadUser);

messagesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (req.query.restaurantId) filter.restaurantId = req.query.restaurantId;
    else filter.userId = req.authUser!.id;
    if (req.query.status) filter.status = req.query.status;
    const items = await MessageModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json(serialize(items));
  }),
);

messagesRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    if (req.body.status !== undefined) update.status = req.body.status;
    if (req.body.status === 'read') update.readAt = new Date();
    if (req.body.starred !== undefined) update.starred = req.body.starred;
    if (req.body.reply !== undefined) {
      update.reply = req.body.reply;
      update.repliedAt = new Date();
      update.repliedBy = req.authUser!.id;
    }
    const item = await MessageModel.findOneAndUpdate(
      { _id: req.params.id },
      { $set: update },
      { new: true },
    ).lean();
    if (!item) throw new ApiError(404, 'Message not found');
    res.json(serialize(item));
  }),
);

messagesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await MessageModel.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  }),
);