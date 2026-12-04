import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const StaffSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: {
      type: String,
      enum: ['owner', 'manager', 'cashier', 'kitchen', 'waiter'],
      default: 'cashier',
    },
    isActive: { type: Boolean, default: true },
    lastActiveAt: { type: Date, default: null },
    roleHistory: {
      type: [{ role: String, at: Date, by: { type: Schema.Types.ObjectId, ref: 'User', default: null } }],
      default: [],
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
StaffSchema.index({ restaurantId: 1, userId: 1 }, { unique: true });

export type Staff = InferSchemaType<typeof StaffSchema>;
export const StaffModel = mongoose.model('Staff', StaffSchema);