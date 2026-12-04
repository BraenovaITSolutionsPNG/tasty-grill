import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const LoyaltyTransactionSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    type: { type: String, enum: ['earned', 'redeemed', 'expired', 'adjusted', 'bonus'], required: true },
    points: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    description: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
LoyaltyTransactionSchema.index({ customerId: 1 });
LoyaltyTransactionSchema.index({ restaurantId: 1 });

export type LoyaltyTransaction = InferSchemaType<typeof LoyaltyTransactionSchema>;
export const LoyaltyTransactionModel = mongoose.model(
  'LoyaltyTransaction',
  LoyaltyTransactionSchema,
);