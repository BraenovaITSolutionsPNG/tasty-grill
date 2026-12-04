import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const OrderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    productName: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1 },
      unitPrice: { type: Number, required: true, min: 0 },
      status: { type: String, enum: ['new', 'preparing', 'ready'], default: 'new' },
      needsKitchen: { type: Boolean, default: true },
      notes: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, _id: true },
);

const PaymentSchema = new Schema(
  {
    method: {
      type: String,
      enum: ['cash', 'eftpos', 'bank_transfer', 'bsp', 'kina_bank', 'anz', 'westpac', 'other'],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
    reference: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, _id: true },
);

const OrderSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    tableId: { type: Schema.Types.ObjectId, ref: 'DiningTable', default: null },
    orderNumber: { type: Number, required: true },
    status: {
      type: String,
      enum: ['open', 'sent_to_kitchen', 'preparing', 'ready', 'served', 'paid', 'cancelled'],
      default: 'open',
    },
    orderType: { type: String, enum: ['dine_in', 'takeaway', 'delivery'], default: 'dine_in' },
    source: { type: String, enum: ['pos', 'self_service'], default: 'pos' },
    subtotal: { type: Number, required: true, default: 0 },
    discountType: { type: String, enum: ['none', 'percent', 'amount'], default: 'none' },
    discountValue: { type: Number, required: true, default: 0 },
    discountAmount: { type: Number, required: true, default: 0 },
    tax: { type: Number, required: true, default: 0 },
    deliveryFee: { type: Number, required: true, default: 0 },
    total: { type: Number, required: true, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    customerName: { type: String, default: null },
    customerPhone: { type: String, default: null },
    customerNotes: { type: String, default: null },
    isRush: { type: Boolean, default: false },
    estimatedReadyAt: { type: Date, default: null },
    items: { type: [OrderItemSchema], default: [] },
    payments: { type: [PaymentSchema], default: [] },
    refunds: {
      type: [{ amount: { type: Number, required: true, min: 0 }, method: String, reason: String, at: Date, by: { type: Schema.Types.ObjectId, ref: 'User', default: null } }],
      default: [],
    },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);
OrderSchema.index({ restaurantId: 1, createdAt: -1 });
OrderSchema.index({ restaurantId: 1, orderNumber: 1 }, { unique: true });

export type Order = InferSchemaType<typeof OrderSchema>;
export const OrderModel = mongoose.model('Order', OrderSchema);