import { Router } from 'express';
import { IngredientModel, StockMovementModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const inventoryRouter = Router();
inventoryRouter.use(requireAuth, loadUser, resolveTenant);

async function logMovement(restaurantId: string, ingredientId: string, type: string, quantity: number, balanceAfter: number, note: string | null, by: string, orderId: string | null = null) {
  await StockMovementModel.create({ restaurantId, ingredientId, type, quantity, balanceAfter, note, createdBy: by, orderId });
}

// GET /api/inventory/ingredients
inventoryRouter.get(
  '/ingredients',
  asyncHandler(async (req, res) => {
    const items = await IngredientModel.find({ restaurantId: req.tenant!.restaurantId }).sort({ name: 1 }).lean();
    res.json(serialize(items).map((i: Record<string, unknown>) => ({ ...i, value: Math.round(Number(i.currentStock) * Number(i.unitCost) * 100) / 100 })));
  }),
);

// POST /api/inventory/ingredients
inventoryRouter.post(
  '/ingredients',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    if (!name) throw new ApiError(400, 'Ingredient name is required');
    const item = await IngredientModel.create({
      restaurantId: req.tenant!.restaurantId,
      name,
      sku: req.body.sku ?? null,
      supplier: req.body.supplier ?? null,
      unit: req.body.unit ?? 'unit',
      unitCost: Number(req.body.unitCost ?? 0),
      currentStock: Number(req.body.currentStock ?? 0),
      reorderLevel: Number(req.body.reorderLevel ?? 0),
    });
    await logMovement(req.tenant!.restaurantId, String(item._id), 'initial', Number(item.currentStock), Number(item.currentStock), 'Opening stock', req.authUser!.id);
    res.status(201).json(serialize(item));
  }),
);

// PUT /api/inventory/ingredients/:id
inventoryRouter.put(
  '/ingredients/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const current = await IngredientModel.findOne({ _id: req.params.id, restaurantId: req.tenant!.restaurantId }).lean();
    if (!current) throw new ApiError(404, 'Ingredient not found');
    const update: Record<string, unknown> = {};
    for (const key of ['name', 'sku', 'supplier', 'unit', 'unitCost', 'reorderLevel'] as const) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    if (req.body.currentStock !== undefined) {
      const next = Number(req.body.currentStock);
      if (!(next >= 0)) throw new ApiError(400, 'Stock cannot be negative');
      update.currentStock = next;
      const diff = next - Number(current.currentStock);
      if (diff !== 0) {
        const item = await IngredientModel.findOneAndUpdate({ _id: req.params.id, restaurantId: req.tenant!.restaurantId }, { $set: update }, { new: true }).lean();
        if (!item) throw new ApiError(404, 'Ingredient not found');
        await logMovement(req.tenant!.restaurantId, String(item._id), 'adjust', diff, next, 'Manual edit', req.authUser!.id);
        res.json(serialize(item));
        return;
      }
    }
    const item = await IngredientModel.findOneAndUpdate({ _id: req.params.id, restaurantId: req.tenant!.restaurantId }, { $set: update }, { new: true }).lean();
    res.json(serialize(item));
  }),
);

// GET /api/inventory/movements — optional ?ingredientId=
inventoryRouter.get(
  '/movements',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { restaurantId: req.tenant!.restaurantId };
    if (req.query.ingredientId) filter.ingredientId = req.query.ingredientId;
    const items = await StockMovementModel.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    res.json(serialize(items));
  }),
);

// POST /api/inventory/restock
inventoryRouter.post(
  '/restock',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const ingredientId = String(req.body.ingredientId ?? '');
    const quantity = Number(req.body.quantity);
    if (!ingredientId) throw new ApiError(400, 'ingredientId is required');
    if (!(quantity > 0)) throw new ApiError(400, 'Quantity must be greater than zero');
    const item = await IngredientModel.findOneAndUpdate(
      { _id: ingredientId, restaurantId: req.tenant!.restaurantId },
      { $inc: { currentStock: quantity } },
      { new: true },
    ).lean();
    if (!item) throw new ApiError(404, 'Ingredient not found');
    await logMovement(req.tenant!.restaurantId, ingredientId, 'restock', quantity, Number(item.currentStock), req.body.note ?? null, req.authUser!.id);
    res.json(serialize(item));
  }),
);

// POST /api/inventory/adjust
inventoryRouter.post(
  '/adjust',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const ingredientId = String(req.body.ingredientId ?? '');
    const quantity = Number(req.body.quantity);
    if (!ingredientId) throw new ApiError(400, 'ingredientId is required');
    if (!(quantity >= 0)) throw new ApiError(400, 'Quantity cannot be negative');
    const current = await IngredientModel.findOne({ _id: ingredientId, restaurantId: req.tenant!.restaurantId }).lean();
    if (!current) throw new ApiError(404, 'Ingredient not found');
    const diff = quantity - Number(current.currentStock);
    const item = await IngredientModel.findOneAndUpdate(
      { _id: ingredientId, restaurantId: req.tenant!.restaurantId },
      { $set: { currentStock: quantity } },
      { new: true },
    ).lean();
    await logMovement(req.tenant!.restaurantId, ingredientId, 'adjust', diff, quantity, req.body.note ?? null, req.authUser!.id);
    res.json(serialize(item));
  }),
);

// DELETE /api/inventory/ingredients/:id
inventoryRouter.delete(
  '/ingredients/:id',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const item = await IngredientModel.findOneAndDelete({ _id: req.params.id, restaurantId: req.tenant!.restaurantId }).lean();
    if (!item) throw new ApiError(404, 'Ingredient not found');
    res.json({ ok: true });
  }),
);