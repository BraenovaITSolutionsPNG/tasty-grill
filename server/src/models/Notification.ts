import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const NotificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    message: { type: String, required: true },
    link: { type: String, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Notification = InferSchemaType<typeof NotificationSchema>;
export const NotificationModel = mongoose.model('Notification', NotificationSchema);