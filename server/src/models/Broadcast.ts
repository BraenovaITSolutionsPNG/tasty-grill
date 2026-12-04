import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const BroadcastSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
BroadcastSchema.index({ restaurantId: 1, createdAt: -1 });

export type Broadcast = InferSchemaType<typeof BroadcastSchema>;
export const BroadcastModel = mongoose.model('Broadcast', BroadcastSchema);