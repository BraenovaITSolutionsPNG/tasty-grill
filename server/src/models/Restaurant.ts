import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const RestaurantSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    name: { type: String, required: true },
    legalName: { type: String, default: null },
    taxId: { type: String, default: null },
    address: { type: String, default: '' },
    currency: { type: String, default: 'PGK' },
    logoUrl: { type: String, default: null },
    faviconUrl: { type: String, default: null },
    coverImageUrl: { type: String, default: null },
    accentColor: { type: String, default: null },
    receiptHeader: { type: String, default: null },
    receiptFooter: { type: String, default: null },
    taxRate: { type: Number, default: 0, min: 0 },
    loyaltyEnabled: { type: Boolean, default: false },
    loyaltyPointsPerKina: { type: Number, default: 1.0 },
    loyaltyKinaPerPoint: { type: Number, default: 1.0 },
    loyaltyMinPointsRedeem: { type: Number, default: 100 },
    onlineOrderingEnabled: { type: Boolean, default: false },
    onlineOrderOpen: { type: Boolean, default: true },
    onlineMinOrder: { type: Number, default: 0 },
    onlineDeliveryFee: { type: Number, default: 0 },
    onlineBusinessHours: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Restaurant = InferSchemaType<typeof RestaurantSchema>;
export const RestaurantModel = mongoose.model('Restaurant', RestaurantSchema);