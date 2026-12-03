import mongoose, { Schema, type InferSchemaType } from 'mongoose';

// Per-restaurant daily order number counter.
const OrderCounterSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, unique: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    lastNumber: { type: Number, required: true, default: 0 },
  },
  { timestamps: false },
);

export type OrderCounter = InferSchemaType<typeof OrderCounterSchema>;
export const OrderCounterModel = mongoose.model('OrderCounter', OrderCounterSchema);