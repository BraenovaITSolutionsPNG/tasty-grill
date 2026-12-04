import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const PromotionSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    title: { type: String, required: true },
    subtitle: { type: String, default: null },
    imageUrl: { type: String, default: null },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    startDate: { type: String, default: null },
    endDate: { type: String, default: null },
    discountType: { type: String, enum: ['none', 'percent', 'amount'], default: 'none' },
    discountValue: { type: Number, default: 0 },
    usageLimit: { type: Number, default: 0 },
    usageCount: { type: Number, default: 0 },
    placement: { type: String, enum: ['banner', 'menu'], default: 'banner' },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);
PromotionSchema.index({ restaurantId: 1 });

export type Promotion = InferSchemaType<typeof PromotionSchema>;
export const PromotionModel = mongoose.model('Promotion', PromotionSchema);