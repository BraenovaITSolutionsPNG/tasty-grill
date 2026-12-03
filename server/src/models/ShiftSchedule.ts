import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const ShiftScheduleSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff', required: true },
    scheduleDate: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type ShiftSchedule = InferSchemaType<typeof ShiftScheduleSchema>;
export const ShiftScheduleModel = mongoose.model('ShiftSchedule', ShiftScheduleSchema);