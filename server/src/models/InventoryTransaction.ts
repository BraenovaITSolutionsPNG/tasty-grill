import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const InventoryTransactionSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    ingredientId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    type: { type: String, enum: ['restock', 'sale_deduction', 'adjustment', 'waste'], required: true },
    quantity: { type: Number, required: true },
    referenceOrderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    reference: { type: String, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
InventoryTransactionSchema.index({ ingredientId: 1, createdAt: -1 });

export type InventoryTransaction = InferSchemaType<typeof InventoryTransactionSchema>;
export const InventoryTransactionModel = mongoose.model(
  'InventoryTransaction',
  InventoryTransactionSchema,
);