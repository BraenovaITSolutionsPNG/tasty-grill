import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const ExpenseCategorySchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    name: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
ExpenseCategorySchema.index({ restaurantId: 1, name: 1 }, { unique: true });

export type ExpenseCategory = InferSchemaType<typeof ExpenseCategorySchema>;
export const ExpenseCategoryModel = mongoose.model('ExpenseCategory', ExpenseCategorySchema);