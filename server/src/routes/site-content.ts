import { Router } from 'express';
import { SiteContentModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, requirePlatformAdmin } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const siteContentRouter = Router();

// GET /api/site-content — public
siteContentRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await SiteContentModel.find().sort({ key: 1 }).lean();
    res.json(serialize(items));
  }),
);

// PUT /api/site-content — admin only, { items: [{ key, value }] }
siteContentRouter.put(
  '/',
  requireAuth,
  loadUser,
  requirePlatformAdmin,
  asyncHandler(async (req, res) => {
    const items = req.body.items;
    if (!Array.isArray(items)) throw new ApiError(400, 'items must be an array');
    for (const item of items) {
      const key = String(item.key ?? '').trim();
      if (!key) throw new ApiError(400, 'site content key is required');
      await SiteContentModel.findOneAndUpdate(
        { key },
        { $set: { value: item.value ?? null } },
        { upsert: true, new: true },
      );
    }
    const all = await SiteContentModel.find().sort({ key: 1 }).lean();
    res.json(serialize(all));
  }),
);