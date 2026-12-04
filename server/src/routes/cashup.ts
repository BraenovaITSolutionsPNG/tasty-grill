import { Router } from 'express';
import { CashupModel, ShiftModel, OrderModel, ExpenseModel } from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { requireAuth, loadUser, resolveTenant, requireRole } from '../middleware/auth.js';
import { serialize } from '../utils/serialize.js';

export const cashupRouter = Router();
cashupRouter.use(requireAuth, loadUser, resolveTenant);

// GET /api/cashup
cashupRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await CashupModel.find({ restaurantId: req.tenant!.restaurantId })
      .sort({ closedAt: -1 })
      .lean();
    res.json(serialize(items));
  }),
);

// POST /api/cashup — close a shift/day with computed totals
cashupRouter.post(
  '/',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const restaurantId = req.tenant!.restaurantId;
    const shiftId = req.body.shiftId ?? null;
    const day = req.body.date as string | undefined;
    const start = day ? new Date(`${day}T00:00:00`) : new Date(new Date().setHours(0, 0, 0, 0));
    const end = day ? new Date(`${day}T23:59:59.999`) : new Date();

    const orders = await OrderModel.find({
      restaurantId,
      status: { $ne: 'cancelled' },
      createdAt: { $gte: start, $lte: end },
    }).lean();
    const expenses = await ExpenseModel.find({ restaurantId, createdAt: { $gte: start, $lte: end } }).lean();

    let cashTotal = 0;
    let eftposTotal = 0;
    let bankTransferTotal = 0;
    const breakdown = new Map<string, number>();
    for (const o of orders) {
      for (const p of o.payments ?? []) {
        const amt = Number(p.amount);
        if (p.method === 'cash') cashTotal += amt;
        else if (p.method === 'eftpos') eftposTotal += amt;
        else bankTransferTotal += amt;
        breakdown.set(p.method, (breakdown.get(p.method) ?? 0) + amt);
      }
    }
    const expenseTotal = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const paymentsTotal = cashTotal + eftposTotal + bankTransferTotal;
    const refunds = Number(req.body.refunds ?? 0);
    // Net sales are based on money actually taken, minus refunds and expenses.
    const netSales = paymentsTotal - refunds - expenseTotal;

    // Prevent closing the same shift/day twice.
    const dupFilter: Record<string, unknown> = { restaurantId };
    if (shiftId) dupFilter.shiftId = shiftId;
    else dupFilter.closedAt = { $gte: start, $lte: end };
    const duplicate = await CashupModel.exists({ ...dupFilter, voided: { $ne: true } });
    if (duplicate) throw new ApiError(409, 'A cashup has already been closed for this shift/day');

    const cashup = await CashupModel.create({
      restaurantId,
      shiftId,
      cashTotal,
      eftposTotal,
      bankTransferTotal,
      refunds,
      expenses: expenseTotal,
      netSales,
      orderCount: orders.length,
      paymentBreakdown: [...breakdown.entries()].map(([method, amount]) => ({ method, amount: Math.round(amount * 100) / 100 })),
      expenseList: expenses.map((e) => ({ description: e.note ?? e.category ?? 'Expense', amount: Number(e.amount) })),
      notes: req.body.notes ?? null,
      closedBy: req.authUser!.id,
      closedAt: new Date(),
    });

    if (shiftId) {
      await ShiftModel.updateOne({ _id: shiftId, restaurantId }, { $set: { clockOut: new Date() } });
    }
    res.status(201).json(serialize(cashup));
  }),
);

// POST /api/cashup/:id/reopen — void a cashup so the day can be closed again
cashupRouter.post(
  '/:id/reopen',
  requireRole('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const cashup = await CashupModel.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.tenant!.restaurantId },
      { $set: { voided: true, reopenedAt: new Date(), reopenedBy: req.authUser!.id } },
      { new: true },
    ).lean();
    if (!cashup) throw new ApiError(404, 'Cashup not found');
    res.json(serialize(cashup));
  }),
);