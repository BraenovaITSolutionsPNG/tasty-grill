import { Router } from 'express';
import { IngredientModel, InventoryTransactionModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const inventoryRouter = Router();
inventoryRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/inventory/ingredients
inventoryRouter.get(
  '/ingredients',
  asyncHandler(async (req, res) => {
    const items = await IngredientModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ name: 1 })
      .lean();
    res.json(serialize(items));
  }),
);

// POST /api/inventory/ingredients
inventoryRouter.post(
  '/ingredients',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    const unit = String(req.body.unit ?? '').trim();
    if (!name || !unit) throw new ApiError(400, 'Name and unit are required');
    const item = await IngredientModel.create({
      restaurantId: req.tenant!.restaurantId,
      name,
      unit,
      currentStock: Number(req.body.currentStock ?? 0),
      reorderLevel: Number(req.body.reorderLevel ?? 0),
    });
    res.status(201).json(serialize(item));
  }),
);

// PUT /api/inventory/ingredients/:id
inventoryRouter.put(
  '/ingredients/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = {};
    for (const key of ['name', 'unit', 'currentStock', 'reorderLevel'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    const item = await IngredientModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: update },
      { new: true },
    ).lean();
    if (!item) throw new ApiError(404, 'Ingredient not found');
    res.json(serialize(item));
  }),
);

// DELETE /api/inventory/ingredients/:id
inventoryRouter.delete(
  '/ingredients/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const item = await IngredientModel.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!item) throw new ApiError(404, 'Ingredient not found');
    res.json({ ok: true });
  }),
);

// GET /api/inventory/transactions
inventoryRouter.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const txns = await InventoryTransactionModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    res.json(serialize(txns));
  }),
);

// POST /api/inventory/restock — { ingredientId, quantity }
inventoryRouter.post(
  '/restock',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const ingredientId = String(req.body.ingredientId ?? '');
    const quantity = Number(req.body.quantity);
    if (!(quantity > 0)) throw new ApiError(400, 'Quantity must be positive');
    const item = await IngredientModel.findOneAndUpdate(
      { _id: ingredientId, restaurantId: req.tenant!.restaurantId },
      { $inc: { currentStock: quantity } },
      { new: true },
    ).lean();
    if (!item) throw new ApiError(404, 'Ingredient not found');
    await InventoryTransactionModel.create({
      restaurantId: req.tenant!.restaurantId,
      ingredientId: item._id,
      type: 'restock',
      quantity,
      createdBy: req.authUser!.id,
    });
    res.json(serialize(item));
  }),
);

// POST /api/inventory/adjust — { ingredientId, quantity, note }
inventoryRouter.post(
  '/adjust',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const ingredientId = String(req.body.ingredientId ?? '');
    const quantity = Number(req.body.quantity);
    if (!(quantity >= 0)) throw new ApiError(400, 'Quantity cannot be negative');
    const item = await IngredientModel.findOne({
      _id: ingredientId,
      restaurantId: req.tenant!.restaurantId,
    }).lean();
    if (!item) throw new ApiError(404, 'Ingredient not found');
    const diff = quantity - Number(item.currentStock);
    item.currentStock = quantity;
    await IngredientModel.updateOne({ _id: item._id }, { $set: { currentStock: quantity } });
    await InventoryTransactionModel.create({
      restaurantId: req.tenant!.restaurantId,
      ingredientId: item._id,
      type: 'adjustment',
      quantity: diff,
      reference: req.body.note ?? null,
      createdBy: req.authUser!.id,
    });
    res.json(serialize(item));
  }),
);