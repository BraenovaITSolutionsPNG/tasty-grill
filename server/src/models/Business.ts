import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const BusinessSchema = new Schema(
  {
    name: { type: String, required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, enum: ['starter', 'business', 'professional'], default: 'starter' },
    billingCycle: { type: String, enum: ['monthly', 'annual'], default: 'monthly' },
    currentPeriodEnd: { type: Date, default: null },
    isActive: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Business = InferSchemaType<typeof BusinessSchema>;
export const BusinessModel = mongoose.model('Business', BusinessSchema);