import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDb, disconnectDb } from '../config/db.js';
import {
  UserModel,
  BusinessModel,
  RestaurantModel,
  StaffModel,
  DiningTableModel,
  IngredientModel,
  ProductModel,
} from '../models/index.js';
import { provisionTenant } from '../services/provisioning.js';

export async function runSeed(): Promise<void> {
  await connectDb();

  // Platform admin
  const adminEmail = 'admin@kai.pos';
  if (!(await UserModel.findOne({ email: adminEmail }))) {
    await UserModel.create({
      email: adminEmail,
      passwordHash: await bcrypt.hash('Admin12345', 12),
      fullName: 'Platform Admin',
      isPlatformAdmin: true,
    });
    console.log(`[seed] created platform admin ${adminEmail} / Admin12345`);
  }

  // Demo tenant
  const email = 'demo@kai.pos';
  let user = await UserModel.findOne({ email });
  if (!user) {
    const passwordHash = await bcrypt.hash('Demo12345', 12);
    user = await UserModel.create({ email, passwordHash, fullName: 'Demo Owner', isPlatformAdmin: false });
    const { restaurantId } = await provisionTenant({
      userId: String(user._id),
      email,
      fullName: 'Demo Owner',
      businessName: 'Tasty Grill',
      plan: 'professional',
    });
    // Activate the business so the dashboard is unlocked.
    const restaurant = await RestaurantModel.findById(restaurantId).lean();
    if (restaurant) {
      const end = new Date();
      end.setMonth(end.getMonth() + 1);
      await BusinessModel.updateOne(
        { _id: restaurant.businessId },
        { $set: { isActive: true, currentPeriodEnd: end } },
      );
    }

    // A few tables
    await DiningTableModel.create([
      { restaurantId, label: 'T01', capacity: 4, positionX: 0, positionY: 0 },
      { restaurantId, label: 'T02', capacity: 2, positionX: 1, positionY: 0 },
      { restaurantId, label: 'T03', capacity: 6, positionX: 2, positionY: 0 },
    ]);

    // Some ingredients
    await IngredientModel.create([
      { restaurantId, name: 'Rice', unit: 'kg', currentStock: 20, reorderLevel: 5 },
      { restaurantId, name: 'Chicken', unit: 'kg', currentStock: 8, reorderLevel: 10 },
      { restaurantId, name: 'Soft Drink', unit: 'unit', currentStock: 48, reorderLevel: 24 },
    ]);

    console.log(`[seed] created demo tenant ${email} / Demo12345 (restaurant: Tasty Grill)`);
    console.log('[seed] products:', await ProductModel.countDocuments({ restaurantId }));
  } else {
    console.log('[seed] demo user already exists, skipping');
  }

  await disconnectDb();
  console.log('[seed] done');
}

// Auto-run when executed directly (npm run seed).
if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  runSeed().catch(async (err) => {
    console.error('[seed] failed', err);
    await disconnectDb().catch(() => undefined);
    process.exit(1);
  });
}