import { Router } from 'express';
import { ExpenseModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { requirePlan } from '../middleware/plan.js';
import { serialize } from '../utils/serialize.js';

export const accountingRouter = Router();
accountingRouter.use(requireAuth, loadUser, resolveTenant, requireRole('owner', 'manager'), requirePlan('/accounting'));

// GET /api/accounting/expenses
accountingRouter.get(
  '/expenses',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { restaurantId: req.tenant!.restaurantId };
    const items = await ExpenseModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json(serialize(items));
  }),
);

accountingRouter.post(
  '/expenses',
  asyncHandler(async (req, res) => {
    const category = String(req.body.category ?? '').trim();
    const amount = Number(req.body.amount);
    if (!category) throw new ApiError(400, 'Category is required');
    if (!(amount >= 0)) throw new ApiError(400, 'Amount must be zero or greater');
    const item = await ExpenseModel.create({
      restaurantId: req.tenant!.restaurantId,
      category,
      amount,
      note: req.body.note ?? null,
      createdBy: req.authUser!.id,
    });
    res.status(201).json(serialize(item));
  }),
);

accountingRouter.put(
  '/expenses/:id',
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['category', 'amount', 'note'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const item = await ExpenseModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!item) throw new ApiError(404, 'Expense not found');
    res.json(serialize(item));
  }),
);

accountingRouter.delete(
  '/expenses/:id',
  asyncHandler(async (req, res) => {
    await ExpenseModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    });
    res.json({ ok: true });
  }),
);