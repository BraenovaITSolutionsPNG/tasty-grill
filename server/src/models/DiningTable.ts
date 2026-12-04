import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const DiningTableSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    label: { type: String, required: true },
    status: { type: String, enum: ['available', 'occupied', 'reserved'], default: 'available' },
    capacity: { type: Number, default: 4 },
    guests: { type: Number, default: 0 },
    positionX: { type: Number, default: 0 },
    positionY: { type: Number, default: 0 },
    statusHistory: {
      type: [{ status: String, at: Date, by: { type: Schema.Types.ObjectId, ref: 'User', default: null } }],
      default: [],
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
DiningTableSchema.index({ restaurantId: 1, label: 1 }, { unique: true });

export type DiningTable = InferSchemaType<typeof DiningTableSchema>;
export const DiningTableModel = mongoose.model('DiningTable', DiningTableSchema);