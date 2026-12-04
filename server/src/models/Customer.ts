import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const CustomerSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    name: { type: String, required: true },
    phone: { type: String, default: null },
    email: { type: String, default: null },
    birthday: { type: String, default: null },
    notes: { type: String, default: null },
    loyaltyPoints: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Customer = InferSchemaType<typeof CustomerSchema>;
export const CustomerModel = mongoose.model('Customer', CustomerSchema);