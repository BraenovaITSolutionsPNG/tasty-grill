import mongoose from 'mongoose';
import {
  OrderModel,
  ProductModel,
  RestaurantModel,
  DiningTableModel,
  StaffModel,
  NotificationModel,
  RecipeModel,
  IngredientModel,
  StockMovementModel,
  type OrderType,
  type PaymentMethod,
} from '../models/index.js';
import { ApiError } from '../middleware/error.js';
import { nextOrderNumber } from '../utils/orderNumber.js';
import { PAYMENT_METHODS } from '../utils/format.js';
import { emitOrderUpdate } from '../realtime.js';

export interface OrderItemInput {
  productId: string;
  quantity: number;
  notes?: string | null;
}

export interface CreateOrderInput {
  restaurantId: string;
  createdBy: string | null;
  items: OrderItemInput[];
  method?: PaymentMethod | null;
  orderType?: OrderType;
  tableId?: string | null;
  source?: 'pos' | 'self_service';
  customerName?: string | null;
  customerPhone?: string | null;
  customerNotes?: string | null;
  takePayment?: boolean;
  discountType?: 'none' | 'percent' | 'amount';
  discountValue?: number;
  deliveryFee?: number;
  minOrder?: number;
}

// Validates and creates an order (items, totals, payment, table occupancy).
// When `takePayment` is false the order is created unpaid (online/self-service).
export async function createOrder(input: CreateOrderInput) {
  const orderType: OrderType = input.orderType ?? 'dine_in';
    if (!['dine_in', 'takeaway', 'delivery'].includes(orderType)) {
      throw new ApiError(400, 'Invalid order type');
    }

    if (orderType === 'dine_in' && !input.tableId) {
      throw new ApiError(400, 'A table is required for dine-in orders');
    }
    if (orderType !== 'dine_in' && input.tableId) {
      throw new ApiError(400, 'Only dine-in orders can reference a table');
    }
  if (!input.items || input.items.length === 0) {
    throw new ApiError(400, 'At least one order item is required');
  }

  const restaurant = await RestaurantModel.findById(input.restaurantId).lean();
  if (!restaurant) throw new ApiError(404, 'Restaurant not found');
  const taxRate = Number(restaurant.taxRate ?? 0);

  const session = await mongoose.startSession();
  try {
    let created: Record<string, unknown> | undefined;
    await session.withTransaction(async () => {
      // Resolve products and compute subtotal.
      const cleanItems: {
        productId: string;
        productName: string;
        quantity: number;
        unitPrice: number;
        notes: string | null;
        needsKitchen: boolean;
        status: 'new' | 'preparing' | 'ready';
      }[] = [];
      let subtotal = 0;

      for (const raw of input.items) {
        const quantity = Number(raw.quantity);
        if (!Number.isInteger(quantity) || quantity <= 0) {
          throw new ApiError(400, 'Order quantities must be positive integers');
        }
        const notes = raw.notes ?? null;
        if (notes && notes.length > 500) {
          throw new ApiError(400, 'Order item notes are too long');
        }
        const product = await ProductModel.findOne({
          _id: raw.productId,
          restaurantId: input.restaurantId,
          isActive: true,
        })
          .session(session)
          .lean();
        if (!product) {
          throw new ApiError(400, 'Product is invalid, inactive, or belongs to another restaurant');
        }
        subtotal += quantity * Number(product.price);
        cleanItems.push({
          productId: String(product._id),
          productName: product.name,
          quantity,
          unitPrice: Number(product.price),
          notes,
          needsKitchen: product.needsKitchen !== false,
          status: product.needsKitchen === false ? 'ready' : 'new',
        });
      }

      const minOrder = Number(input.minOrder ?? 0);
      if (minOrder > 0 && subtotal < minOrder) {
        throw new ApiError(400, `Minimum order is K${minOrder}`);
      }

      if (input.tableId) {
        const table = await DiningTableModel.findOne({
          _id: input.tableId,
          restaurantId: input.restaurantId,
        })
          .session(session)
          .lean();
        if (!table) throw new ApiError(400, 'Table not found for this restaurant');
        if (orderType === 'dine_in') {
          const clash = await OrderModel.findOne({
            restaurantId: input.restaurantId,
            tableId: input.tableId,
            status: { $in: ['open', 'sent_to_kitchen', 'preparing', 'ready'] },
          })
            .session(session)
            .lean();
          if (clash) throw new ApiError(400, 'Table is already occupied by an open order');
        }
      }

      const discountType = input.discountType ?? 'none';
      const discountValue = Number(input.discountValue ?? 0);
      let discountAmount = 0;
      if (discountType === 'percent') {
        if (!(discountValue >= 0 && discountValue <= 100)) {
          throw new ApiError(400, 'Discount percent must be between 0 and 100');
        }
        discountAmount = Math.round(subtotal * discountValue) / 100;
      } else if (discountType === 'amount') {
        if (!(discountValue >= 0)) throw new ApiError(400, 'Discount amount cannot be negative');
        discountAmount = Math.min(discountValue, subtotal);
      }
      const discountedSubtotal = subtotal - discountAmount;
      const tax = Math.round(discountedSubtotal * taxRate) / 100;
      const deliveryFee = Number(input.deliveryFee ?? 0);
      const total = discountedSubtotal + tax + deliveryFee;

      const takePayment = input.takePayment !== false;
      if (takePayment) {
        if (!input.method || !PAYMENT_METHODS.includes(input.method)) {
          throw new ApiError(400, 'Unsupported payment method');
        }
      }

      const orderNumber = await nextOrderNumber(input.restaurantId, session);

      const [order] = await OrderModel.create(
        [
          {
            restaurantId: input.restaurantId,
            tableId: input.tableId || null,
            orderNumber,
            status: 'open',
            orderType,
            source: input.source ?? 'pos',
            subtotal,
            discountType,
            discountValue: discountType === 'none' ? 0 : discountValue,
            discountAmount,
            tax,
            deliveryFee,
            total,
            createdBy: input.createdBy,
            customerName: input.customerName ?? null,
            customerPhone: input.customerPhone ?? null,
            customerNotes: input.customerNotes ?? null,
            items: cleanItems.map((i) => ({ ...i, status: 'new' })),
            payments: takePayment ? [{ method: input.method, amount: total }] : [],
          },
        ],
        { session },
      );

      if (orderType === 'dine_in' && input.tableId) {
        await DiningTableModel.updateOne(
          { _id: input.tableId, restaurantId: input.restaurantId },
          { $set: { status: 'occupied' } },
          { session },
        );
      }

      created = { ...order.toObject(), id: String(order._id) };
    });
    emitOrderUpdate(input.restaurantId);
    return created!;
  } finally {
    await session.endSession();
  }
}

// Advances an order through the kitchen pipeline and notifies waiters/cashiers.
export async function advanceKitchen(orderId: string, restaurantId: string, actorRole: string, action: string) {
  if (!['preparing', 'ready', 'served', 'recall'].includes(action)) {
    throw new ApiError(400, `Invalid action: ${action}`);
  }
  if (actorRole !== 'kitchen') {
    throw new ApiError(403, 'Only kitchen staff can update orders');
  }

  const order = await OrderModel.findOne({ _id: orderId, restaurantId });
  if (!order) throw new ApiError(404, 'Order not found or access denied');

  if (action === 'preparing') {
    order.status = 'preparing';
    order.items.forEach((i) => {
      if (i.needsKitchen !== false && i.status === 'new') i.status = 'preparing';
    });
    if (!order.estimatedReadyAt) {
      order.estimatedReadyAt = new Date(Date.now() + 15 * 60 * 1000);
    }
  } else if (action === 'ready') {
    order.status = 'ready';
    order.items.forEach((i) => {
      if (i.needsKitchen !== false && (i.status === 'new' || i.status === 'preparing')) i.status = 'ready';
    });
  } else if (action === 'served') {
    order.status = 'served';
    order.items.forEach((i) => {
      i.status = 'ready';
    });
    if (order.tableId) {
      await DiningTableModel.updateOne({ _id: order.tableId, restaurantId }, { $set: { status: 'available' } });
    }
    await depleteForOrder(order, restaurantId);
  } else if (action === 'recall') {
    if (order.status === 'ready') {
      order.status = 'preparing';
      order.items.forEach((i) => {
        if (i.needsKitchen !== false && i.status === 'ready') i.status = 'preparing';
      });
    } else if (order.status === 'preparing') {
      order.status = 'open';
      order.items.forEach((i) => {
        if (i.needsKitchen !== false && i.status === 'preparing') i.status = 'new';
      });
    } else {
      throw new ApiError(400, 'This order cannot be recalled');
    }
    order.estimatedReadyAt = null;
  }
  order.updatedAt = new Date();
  await order.save();
  emitOrderUpdate(restaurantId);

  if (action === 'ready') {
    const table = order.tableId ? await DiningTableModel.findById(order.tableId).lean() : null;
    const msg =
      `Order #${order.orderNumber}` +
      (order.orderType === 'takeaway' ? ' is ready for pickup' : ' is ready to serve') +
      (table ? ` (Table ${table.label})` : '');
    const candidates = await StaffModel.find({
      restaurantId,
      isActive: true,
      role: { $in: ['waiter', 'cashier'] },
    }).lean();
    for (const s of candidates) {
      const dup = await NotificationModel.exists({
        userId: s.userId,
        link: '/orders',
        message: msg,
        readAt: null,
      });
      if (!dup) {
        await NotificationModel.create({ userId: s.userId, message: msg, link: '/orders' });
      }
    }
  }

  return order;
}

// Records an additional payment against an order and marks it paid when covered.
export async function addPayment(orderId: string, restaurantId: string, method: PaymentMethod, amount: number, reference: string | null) {
  const order = await OrderModel.findOne({ _id: orderId, restaurantId });
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.status === 'cancelled') throw new ApiError(400, 'Cannot pay a cancelled order');
  const paid = order.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  if (!(amount > 0)) throw new ApiError(400, 'Payment amount must be positive');
  const remaining = Number(order.total) - paid;
  if (remaining <= 0) throw new ApiError(400, 'Order is already fully paid');
  if (amount > remaining) throw new ApiError(400, 'Payment exceeds the remaining balance');
  order.payments.push({ method, amount, reference });
  if (paid + amount >= order.total) {
    order.status = 'paid';
  }
  order.updatedAt = new Date();
  await order.save();
  return order;
}

// Voids/cancels a kitchen order (mistake) and frees its table.
export async function voidKitchenOrder(orderId: string, restaurantId: string, actorRole: string) {
  if (actorRole !== 'kitchen') throw new ApiError(403, 'Only kitchen staff can update orders');
  const order = await OrderModel.findOne({ _id: orderId, restaurantId });
  if (!order) throw new ApiError(404, 'Order not found or access denied');
  if (order.status === 'paid' || order.status === 'served') {
    throw new ApiError(400, 'A paid or served order cannot be voided');
  }
  order.status = 'cancelled';
  order.updatedAt = new Date();
  await order.save();
  if (order.tableId && order.orderType === 'dine_in') {
    await DiningTableModel.updateOne({ _id: order.tableId, restaurantId }, { $set: { status: 'available' } });
  }
  emitOrderUpdate(restaurantId);
  return order;
}

// Deducts recipe ingredients from stock when an order is served (auto stock depletion).
export async function depleteForOrder(order: any, restaurantId: string) {
  const items = (order.items ?? []) as { productId: unknown; quantity: number }[];
  if (!items.length) return;
  const productIds = items.map((i) => String(i.productId));
  const recipes = await RecipeModel.find({ restaurantId, productId: { $in: productIds } }).lean();
  if (!recipes.length) return;
  const totals = new Map<string, number>();
  for (const r of recipes) {
    const item = items.find((i) => String(i.productId) === String(r.productId));
    const qty = (item?.quantity ?? 0) * r.quantityRequired;
    const key = String(r.ingredientId);
      totals.set(key, (totals.get(key) ?? 0) + qty);
  }
  for (const [ingId, qty] of totals) {
    if (qty <= 0) continue;
    const ing = await IngredientModel.findOneAndUpdate(
      { _id: ingId, restaurantId },
      { $inc: { currentStock: -qty } },
      { new: true },
    ).lean();
    if (ing) {
      await StockMovementModel.create({
        restaurantId,
        ingredientId: ing._id,
        type: 'usage',
        quantity: -qty,
        balanceAfter: Number(ing.currentStock),
        note: `Order #${order.orderNumber ?? ''}`,
        orderId: order._id as never,
        createdBy: null,
      });
    }
  }
}

// Marks a single order item ready; when every item is ready the order is ready.
export async function bumpItem(orderId: string, restaurantId: string, itemId: string, actorRole: string) {
  if (actorRole !== 'kitchen') throw new ApiError(403, 'Only kitchen staff can update orders');
  const order = await OrderModel.findOne({ _id: orderId, restaurantId });
  if (!order) throw new ApiError(404, 'Order not found or access denied');
  const item = order.items.find((i) => String(i._id) === itemId);
  if (!item) throw new ApiError(404, 'Order item not found');
  item.status = 'ready';
  if (order.items.every((i) => i.status === 'ready')) {
    order.status = 'ready';
  }
  order.updatedAt = new Date();
  await order.save();
  emitOrderUpdate(restaurantId);
  return order;
}

// Toggles the rush/priority flag on an order.
export async function toggleRush(orderId: string, restaurantId: string, isRush: boolean, actorRole: string) {
  if (actorRole !== 'kitchen') throw new ApiError(403, 'Only kitchen staff can update orders');
  const order = await OrderModel.findOne({ _id: orderId, restaurantId });
  if (!order) throw new ApiError(404, 'Order not found or access denied');
  order.isRush = isRush;
  order.updatedAt = new Date();
  await order.save();
  emitOrderUpdate(restaurantId);
  return order;
}

// Records a refund against a paid order.
export async function addRefund(orderId: string, restaurantId: string, amount: number, method: string, reason: string | null, by: string) {
  const order = await OrderModel.findOne({ _id: orderId, restaurantId });
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.status !== 'paid') throw new ApiError(400, 'Only paid orders can be refunded');
  if (!(amount > 0)) throw new ApiError(400, 'Refund amount must be positive');
  const already = (order.refunds ?? []).reduce((s, r) => s + Number(r.amount), 0);
  if (already + amount > Number(order.total)) throw new ApiError(400, 'Refund exceeds the order total');
  order.refunds.push({ amount, method, reason, at: new Date(), by });
  order.updatedAt = new Date();
  await order.save();
  emitOrderUpdate(restaurantId);
  return order;
}