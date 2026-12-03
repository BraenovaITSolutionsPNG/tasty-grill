import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const ExpenseSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    category: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    note: { type: String, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
ExpenseSchema.index({ restaurantId: 1, createdAt: -1 });

export type Expense = InferSchemaType<typeof ExpenseSchema>;
export const ExpenseModel = mongoose.model('Expense', ExpenseSchema);