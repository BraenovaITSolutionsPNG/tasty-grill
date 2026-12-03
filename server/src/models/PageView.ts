import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const PageViewSchema = new Schema(
  {
    path: { type: String, required: true },
    visitorId: { type: String, default: null },
    userAgent: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
PageViewSchema.index({ createdAt: -1 });
PageViewSchema.index({ path: 1 });

export type PageView = InferSchemaType<typeof PageViewSchema>;
export const PageViewModel = mongoose.model('PageView', PageViewSchema);