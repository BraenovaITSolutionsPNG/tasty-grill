export const PLANS = ['starter', 'business', 'professional'] as const;
export type PlanName = (typeof PLANS)[number];

export const BILLING_CYCLES = ['monthly', 'annual'] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const STAFF_ROLES = ['owner', 'manager', 'cashier', 'kitchen', 'waiter'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const PAYMENT_METHODS = [
  'cash',
  'eftpos',
  'bank_transfer',
  'bsp',
  'kina_bank',
  'anz',
  'westpac',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ORDER_STATUSES = [
  'open',
  'sent_to_kitchen',
  'preparing',
  'ready',
  'served',
  'paid',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_TYPES = ['dine_in', 'takeaway', 'delivery'] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const DISCOUNT_TYPES = ['none', 'percent', 'amount'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const ORDER_SOURCES = ['pos', 'self_service'] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export const ITEM_STATUSES = ['new', 'preparing', 'ready'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const TABLE_STATUSES = ['available', 'occupied', 'reserved'] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const INVENTORY_TYPES = ['restock', 'sale_deduction', 'adjustment', 'waste'] as const;
export type InventoryType = (typeof INVENTORY_TYPES)[number];

export const SUBSCRIPTION_METHODS = [
  'bank_transfer',
  'online_bank_transfer',
  'mobile_banking',
  'eftpos',
  'visa_card',
  'cash',
  'other',
] as const;

export const PAYMENT_APPROVAL_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type PaymentApprovalStatus = (typeof PAYMENT_APPROVAL_STATUSES)[number];

export const SUBSCRIPTION_STATUSES = ['pending', 'active', 'expired', 'cancelled'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const LOYALTY_TYPES = ['earned', 'redeemed', 'expired', 'adjusted', 'bonus'] as const;
export type LoyaltyType = (typeof LOYALTY_TYPES)[number];