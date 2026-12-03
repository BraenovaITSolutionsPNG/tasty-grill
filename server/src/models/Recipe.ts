import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const RecipeSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    ingredientId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    quantityRequired: { type: Number, required: true, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
RecipeSchema.index({ productId: 1, ingredientId: 1 }, { unique: true });

export type Recipe = InferSchemaType<typeof RecipeSchema>;
export const RecipeModel = mongoose.model('Recipe', RecipeSchema);