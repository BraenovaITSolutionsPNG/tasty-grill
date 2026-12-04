import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const StockMovementSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    ingredientId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    type: { type: String, enum: ['initial', 'restock', 'adjust', 'usage', 'wastage'], required: true },
    quantity: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, default: 0 },
    note: { type: String, default: null },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
StockMovementSchema.index({ restaurantId: 1, ingredientId: 1, createdAt: -1 });

export type StockMovement = InferSchemaType<typeof StockMovementSchema>;
export const StockMovementModel = mongoose.model('StockMovement', StockMovementSchema);