import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const SubscriptionPaymentSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    amount: { type: Number, required: true, default: 0 },
    method: {
      type: String,
      enum: [
        'bank_transfer',
        'online_bank_transfer',
        'mobile_banking',
        'eftpos',
        'visa_card',
        'cash',
        'other',
      ],
      required: true,
    },
    bank: { type: String, default: null },
    reference: { type: String, default: null },
    proofUrl: { type: String, default: null },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
SubscriptionPaymentSchema.index({ businessId: 1 });

export type SubscriptionPayment = InferSchemaType<typeof SubscriptionPaymentSchema>;
export const SubscriptionPaymentModel = mongoose.model(
  'SubscriptionPayment',
  SubscriptionPaymentSchema,
);