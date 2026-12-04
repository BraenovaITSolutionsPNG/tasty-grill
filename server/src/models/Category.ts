import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const CategorySchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    name: { type: String, required: true },
    description: { type: String, default: null },
    imageUrl: { type: String, default: null },
    color: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
CategorySchema.index({ restaurantId: 1, name: 1 }, { unique: true });

export type Category = InferSchemaType<typeof CategorySchema>;
export const CategoryModel = mongoose.model('Category', CategorySchema);