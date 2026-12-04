import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const MessageSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', default: null },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true },
    email: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['new', 'read', 'archived'], default: 'new' },
    readAt: { type: Date, default: null },
    starred: { type: Boolean, default: false },
    reply: { type: String, default: null },
    repliedAt: { type: Date, default: null },
    repliedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
MessageSchema.index({ restaurantId: 1 });
MessageSchema.index({ status: 1 });

export type Message = InferSchemaType<typeof MessageSchema>;
export const MessageModel = mongoose.model('Message', MessageSchema);