import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const CashupSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    shiftId: { type: Schema.Types.ObjectId, ref: 'Shift', default: null },
    cashTotal: { type: Number, default: 0 },
    eftposTotal: { type: Number, default: 0 },
    bankTransferTotal: { type: Number, default: 0 },
    refunds: { type: Number, default: 0 },
    expenses: { type: Number, default: 0 },
    netSales: { type: Number, default: 0 },
    orderCount: { type: Number, default: 0 },
    paymentBreakdown: { type: [{ method: String, amount: Number }], default: [] },
    expenseList: { type: [{ description: String, amount: Number }], default: [] },
    notes: { type: String, default: null },
    voided: { type: Boolean, default: false },
    reopenedAt: { type: Date, default: null },
    reopenedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    closedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    closedAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);
CashupSchema.index({ restaurantId: 1, closedAt: -1 });

export type Cashup = InferSchemaType<typeof CashupSchema>;
export const CashupModel = mongoose.model('Cashup', CashupSchema);