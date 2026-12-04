import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const ReservationSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    tableId: { type: Schema.Types.ObjectId, ref: 'DiningTable', default: null },
    customerName: { type: String, required: true },
    customerPhone: { type: String, default: null },
    customerEmail: { type: String, default: null },
    partySize: { type: Number, default: 2 },
    reservationDate: { type: String, required: true }, // YYYY-MM-DD
    reservationTime: { type: String, required: true }, // HH:MM
    durationMinutes: { type: Number, default: 90 },
    status: { type: String, default: 'pending' },
    notes: { type: String, default: null },
    deposit: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);
ReservationSchema.index({ restaurantId: 1, reservationDate: 1 });

export type Reservation = InferSchemaType<typeof ReservationSchema>;
export const ReservationModel = mongoose.model('Reservation', ReservationSchema);