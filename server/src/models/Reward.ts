import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const RewardSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    name: { type: String, required: true },
    points: { type: Number, required: true, min: 1 },
    description: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
RewardSchema.index({ restaurantId: 1 });

export type Reward = InferSchemaType<typeof RewardSchema>;
export const RewardModel = mongoose.model('Reward', RewardSchema);