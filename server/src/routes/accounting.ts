import { Router } from 'express';
import { ExpenseModel, ExpenseCategoryModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const accountingRouter = Router();
accountingRouter.use(requireAuth, loadUser, resolveTenant, requireRole('owner', 'manager'));

// GET /api/accounting/expenses
accountingRouter.get(
  '/expenses',
  asyncHandler(async (req, res) => {
    const items = await ExpenseModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ createdAt: -1 })
      .lean();
    res.json(serialize(items));
  }),
);

// POST /api/accounting/expenses
accountingRouter.post(
  '/expenses',
  asyncHandler(async (req, res) => {
    const category = String(req.body.category ?? '').trim();
    const amount = Number(req.body.amount);
    if (!category) throw new ApiError(400, 'Category is required');
    if (!(amount > 0)) throw new ApiError(400, 'Amount must be greater than zero');
    const item = await ExpenseModel.create({
      restaurantId: req.tenant!.restaurantId,
      category,
      amount,
      note: req.body.note ?? null,
      receiptUrl: req.body.receiptUrl ?? null,
      isRecurring: req.body.isRecurring === true,
      frequency: req.body.frequency ?? 'none',
      nextDue: req.body.nextDue ?? null,
      createdBy: req.authUser!.id,
    });
    res.status(201).json(serialize(item));
  }),
);

// PUT /api/accounting/expenses/:id
accountingRouter.put(
  '/expenses/:id',
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    if (req.body.category !== undefined) {
      const category = String(req.body.category).trim();
      if (!category) throw new ApiError(400, 'Category is required');
      update.category = category;
    }
    if (req.body.amount !== undefined) {
      const amount = Number(req.body.amount);
      if (!(amount > 0)) throw new ApiError(400, 'Amount must be greater than zero');
      update.amount = amount;
    }
    for (const key of ['note', 'receiptUrl', 'isRecurring', 'frequency', 'nextDue'] as const) {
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

// DELETE /api/accounting/expenses/:id
accountingRouter.delete(
  '/expenses/:id',
  asyncHandler(async (req, res) => {
    const item = await ExpenseModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!item) throw new ApiError(404, 'Expense not found');
    res.json({ ok: true });
  }),
);

// Categories
accountingRouter.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const items = await ExpenseCategoryModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ name: 1 })
      .lean();
    res.json(serialize(items));
  }),
);

accountingRouter.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    if (!name) throw new ApiError(400, 'Category name is required');
    const item = await ExpenseCategoryModel.create({ restaurantId: req.tenant!.restaurantId, name });
    res.status(201).json(serialize(item));
  }),
);

accountingRouter.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    await ExpenseCategoryModel.findOneAndDelete({ _id: req.params.id, restaurantId: req.tenant!.restaurantId });
    res.json({ ok: true });
  }),
);