import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const ShiftSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff', required: true },
    clockIn: { type: Date, default: Date.now },
    clockOut: { type: Date, default: null },
    scheduledShiftId: { type: Schema.Types.ObjectId, ref: 'ShiftSchedule', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
ShiftSchema.index({ restaurantId: 1, staffId: 1, clockIn: -1 });

export type Shift = InferSchemaType<typeof ShiftSchema>;
export const ShiftModel = mongoose.model('Shift', ShiftSchema);