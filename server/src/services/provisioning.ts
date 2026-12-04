import mongoose from 'mongoose';
import {
  BusinessModel,
  RestaurantModel,
  StaffModel,
  CategoryModel,
  ProductModel,
  type PlanName,
} from '../models/index.js';

export interface ProvisionInput {
  userId: string;
  email: string;
  fullName: string;
  businessName: string;
  plan: PlanName;
}

export interface ProvisionResult {
  businessId: string;
  restaurantId: string;
}

const STARTER_MENU: { category: string; items: { name: string; price: number }[] }[] = [
  {
    category: 'Food',
    items: [
      { name: 'Chicken Fried Rice', price: 25.0 },
      { name: 'Fish & Chips', price: 32.0 },
      { name: 'Chicken Steak', price: 38.0 },
      { name: 'BBQ Pork Ribs', price: 42.0 },
    ],
  },
  {
    category: 'Drinks',
    items: [
      { name: 'Coca-Cola (330ml)', price: 5.5 },
      { name: 'Fresh Water (1.5L)', price: 5.0 },
      { name: 'Mango Juice', price: 8.0 },
    ],
  },
  {
    category: 'Snacks',
    items: [
      { name: 'Crisps', price: 4.0 },
      { name: 'Chicken Roll', price: 12.0 },
    ],
  },
  {
    category: 'Desserts',
    items: [{ name: 'Ice Cream Sundae', price: 8.0 }],
  },
];

// Creates a brand-new tenant: business, restaurant, owner staff, and a starter
// menu so the POS is ready to use immediately.
export async function provisionTenant(input: ProvisionInput): Promise<ProvisionResult> {
  const session = await mongoose.startSession();
  try {
    let result: ProvisionResult | undefined;
    await session.withTransaction(async () => {
      const [business] = await BusinessModel.create(
        [
          {
            name: input.businessName,
            ownerId: input.userId,
            plan: input.plan,
            isActive: true,
          },
        ],
        { session },
      );
      const [restaurant] = await RestaurantModel.create(
        [
          {
            businessId: business._id,
            name: `${input.businessName} — Main`,
            address: '',
            currency: 'PGK',
          },
        ],
        { session },
      );
      await StaffModel.create(
        [{ restaurantId: restaurant._id, userId: input.userId, role: 'owner', isActive: true }],
        { session },
      );

      let sort = 0;
      for (const group of STARTER_MENU) {
        const [category] = await CategoryModel.create(
          [{ restaurantId: restaurant._id, name: group.category, sortOrder: ++sort }],
          { session },
        );
        let itemSort = 0;
        await ProductModel.create(
          group.items.map((item) => ({
            restaurantId: restaurant._id,
            categoryId: category._id,
            name: item.name,
            price: item.price,
            needsKitchen: group.category !== 'Drinks',
            sortOrder: ++itemSort,
          })),
          { session, ordered: true },
        );
      }

      result = { businessId: String(business._id), restaurantId: String(restaurant._id) };
    });
    return result!;
  } finally {
    await session.endSession();
  }
}