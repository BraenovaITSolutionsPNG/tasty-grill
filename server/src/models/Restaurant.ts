import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const RestaurantSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    name: { type: String, required: true },
    address: { type: String, default: '' },
    currency: { type: String, default: 'PGK' },
    logoUrl: { type: String, default: null },
    taxRate: { type: Number, default: 0, min: 0 },
    loyaltyEnabled: { type: Boolean, default: false },
    loyaltyPointsPerKina: { type: Number, default: 1.0 },
    loyaltyKinaPerPoint: { type: Number, default: 1.0 },
    loyaltyMinPointsRedeem: { type: Number, default: 100 },
    onlineOrderingEnabled: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Restaurant = InferSchemaType<typeof RestaurantSchema>;
export const RestaurantModel = mongoose.model('Restaurant', RestaurantSchema);