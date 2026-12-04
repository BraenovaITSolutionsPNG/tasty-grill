import { Router } from 'express';
import {
  RestaurantModel,
  BusinessModel,
  CategoryModel,
  ProductModel,
  DiningTableModel,
  PromotionModel,
  MessageModel,
  PageViewModel,
} from '../models/index.js';
import { asyncHandler, ApiError } from '../middleware/error.js';
import { serialize } from '../utils/serialize.js';
import { createOrder } from '../services/orders.js';
import { planHasFeature } from '../utils/plans.js';
import type { PlanName } from '../models/enums.js';

export const publicRouter = Router();

// GET /api/public/menu/:restaurantId — digital menu payload
publicRouter.get(
  '/menu/:restaurantId',
  asyncHandler(async (req, res) => {
    const restaurant = await RestaurantModel.findById(req.params.restaurantId).lean();
    if (!restaurant) throw new ApiError(404, 'Restaurant not found');
    const business = await BusinessModel.findById(restaurant.businessId).lean();
    const plan = (business?.plan as PlanName) ?? 'starter';
    if (!planHasFeature(plan, 'digital_menu')) {
      throw new ApiError(403, 'Digital menu is not available on this plan');
    }
    const [categories, products, tables, promotions] = await Promise.all([
      CategoryModel.find({ restaurantId: restaurant._id }).sort({ sortOrder: 1 }).lean(),
      ProductModel.find({ restaurantId: restaurant._id, isActive: true }).sort({ sortOrder: 1 }).lean(),
      DiningTableModel.find({ restaurantId: restaurant._id }).sort({ label: 1 }).lean(),
      PromotionModel.find({ restaurantId: restaurant._id, isActive: true }).sort({ sortOrder: 1 }).lean(),
    ]);
    res.json({
      restaurant: serialize(restaurant),
      categories: serialize(categories),
      products: serialize(products),
      tables: serialize(tables),
      promotions: serialize(promotions),
      settings: {
        isOpen: restaurant.onlineOrderOpen !== false,
        minOrder: Number(restaurant.onlineMinOrder ?? 0),
        deliveryFee: Number(restaurant.onlineDeliveryFee ?? 0),
        businessHours: restaurant.onlineBusinessHours ?? null,
        accentColor: restaurant.accentColor ?? null,
        coverImageUrl: restaurant.coverImageUrl ?? null,
      },
    });
  }),
);

// POST /api/public/orders — self-service / online order (no payment taken)
publicRouter.post(
  '/orders',
  asyncHandler(async (req, res) => {
    const restaurantId = String(req.body.restaurantId ?? '');
    const restaurant = await RestaurantModel.findById(restaurantId).lean();
    if (!restaurant) throw new ApiError(404, 'Restaurant not found');
    if (!restaurant.onlineOrderingEnabled) {
      throw new ApiError(403, 'Online ordering is disabled');
    }
    if (restaurant.onlineOrderOpen === false) {
      throw new ApiError(403, 'Online ordering is currently closed');
    }
    const orderType = req.body.orderType ?? 'takeaway';
    const order = await createOrder({
      restaurantId,
      createdBy: null,
      items: req.body.items ?? [],
      orderType,
      tableId: req.body.tableId ?? null,
      source: 'self_service',
      customerName: req.body.customerName ?? null,
      customerPhone: req.body.customerPhone ?? null,
      customerNotes: req.body.customerNotes ?? null,
      takePayment: false,
      minOrder: Number(restaurant.onlineMinOrder ?? 0),
      deliveryFee: orderType === 'delivery' ? Number(restaurant.onlineDeliveryFee ?? 0) : 0,
    });
    res.status(201).json(serialize(order));
  }),
);

// POST /api/track — anonymous page-view tracking
publicRouter.post(
  '/track',
  asyncHandler(async (req, res) => {
    await PageViewModel.create({
      path: String(req.body.path ?? '').slice(0, 500),
      visitorId: req.body.visitorId ?? null,
      userAgent: String(req.headers['user-agent'] ?? '').slice(0, 500),
    });
    res.status(204).end();
  }),
);

// POST /api/public/messages — contact form
publicRouter.post(
  '/messages',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    const email = String(req.body.email ?? '').trim();
    const subject = String(req.body.subject ?? '').trim();
    const message = String(req.body.message ?? '').trim();
    if (!name || !email || !subject || !message) throw new ApiError(400, 'All fields are required');
    await MessageModel.create({
      restaurantId: req.body.restaurantId ?? null,
      userId: null,
      name,
      email,
      subject,
      message,
    });
    res.status(201).json({ ok: true });
  }),
);