import type { ClientSession } from 'mongoose';
import { OrderCounterModel } from '../models/index.js';
import { todayKey } from './format.js';

// Atomically returns the next per-restaurant, per-day order number.
export async function nextOrderNumber(restaurantId: string, session?: ClientSession): Promise<number> {
  const day = todayKey();
  const counter = await OrderCounterModel.findOneAndUpdate(
    { restaurantId },
    [
      {
        $set: {
          lastNumber: {
            $cond: [
              { $ne: ['$day', day] },
              1,
              { $add: ['$lastNumber', 1] },
            ],
          },
          day,
        },
      },
    ],
    { new: true, upsert: true, ...(session ? { session } : {}) },
  );
  return counter?.lastNumber ?? 1;
}