import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const IngredientSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    name: { type: String, required: true },
    sku: { type: String, default: null },
    supplier: { type: String, default: null },
    unit: { type: String, required: true },
    unitCost: { type: Number, default: 0 },
    currentStock: { type: Number, default: 0 },
    reorderLevel: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type Ingredient = InferSchemaType<typeof IngredientSchema>;
export const IngredientModel = mongoose.model('Ingredient', IngredientSchema);