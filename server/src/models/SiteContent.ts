import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const SiteContentSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type SiteContent = InferSchemaType<typeof SiteContentSchema>;
export const SiteContentModel = mongoose.model('SiteContent', SiteContentSchema);