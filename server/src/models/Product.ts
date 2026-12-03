import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const ProductSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: null },
    ingredients: { type: String, default: null },
    prepTime: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
ProductSchema.index({ restaurantId: 1, categoryId: 1 });

export type Product = InferSchemaType<typeof ProductSchema>;
export const ProductModel = mongoose.model('Product', ProductSchema);