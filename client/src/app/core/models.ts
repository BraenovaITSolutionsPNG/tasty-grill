export type PaymentMethod =
  | 'cash' | 'eftpos' | 'bank_transfer' | 'bsp' | 'kina_bank' | 'anz' | 'westpac' | 'other';

export type OrderStatus =
  | 'open' | 'sent_to_kitchen' | 'preparing' | 'ready' | 'served' | 'paid' | 'cancelled';

export type StaffRole = 'owner' | 'manager' | 'cashier' | 'kitchen' | 'waiter';

export type PlanName = 'starter' | 'business' | 'professional';

export interface Category {
  id: string;
  restaurantId: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  color?: string | null;
  isActive?: boolean;
  parentId?: string | null;
  sortOrder: number;
  productCount?: number;
  createdAt: string;
}

export interface ProductVariant { name: string; priceDelta: number }

export interface Product {
  id: string;
  restaurantId: string;
  categoryId: string | null;
  name: string;
  sku?: string | null;
  price: number;
  cost?: number;
  imageUrl: string | null;
  ingredients: string | null;
  prepTime: number;
  isActive: boolean;
  needsKitchen?: boolean;
  sortOrder: number;
  variants?: ProductVariant[];
  computedCost?: number;
  margin?: number;
  available?: boolean;
  createdAt: string;
}

export interface OrderItem {
  id?: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: 'new' | 'preparing' | 'ready';
  needsKitchen?: boolean;
  createdAt?: string;
}

export interface Payment {
  id?: string;
  method: PaymentMethod;
  amount: number;
  reference: string | null;
  createdAt?: string;
}

export interface Order {
  id: string;
  restaurantId: string;
  tableId: string | null;
  orderNumber: number;
  status: OrderStatus;
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  source: 'pos' | 'self_service';
  subtotal: number;
  discountType?: 'none' | 'percent' | 'amount';
  discountValue?: number;
  discountAmount?: number;
  tax: number;
  deliveryFee?: number;
  total: number;
  createdBy: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerNotes?: string | null;
  isRush?: boolean;
  estimatedReadyAt?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payments: Payment[];
  refunds?: { amount: number; method: string; reason: string | null; at: string; by: string | null }[];
}

export interface DiningTable {
  id: string;
  restaurantId: string;
  label: string;
  status: 'available' | 'occupied' | 'reserved';
  capacity: number;
  guests?: number;
  positionX: number;
  positionY: number;
  statusHistory?: { status: string; at: string; by: string | null }[];
  activeOrder?: { id: string; orderNumber: number; status: string; total: number; createdAt: string } | null;
  createdAt: string;
}

export interface Ingredient {
  id: string;
  restaurantId: string;
  name: string;
  sku?: string | null;
  supplier?: string | null;
  unit: string;
  unitCost?: number;
  value?: number;
  currentStock: number;
  reorderLevel: number;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  restaurantId: string;
  ingredientId: string;
  type: 'initial' | 'restock' | 'adjust' | 'usage' | 'wastage';
  quantity: number;
  balanceAfter: number;
  note?: string | null;
  createdAt: string;
}

export interface Recipe {
  id: string;
  restaurantId: string;
  productId: string;
  ingredientId: string;
  quantityRequired: number;
  prepSteps?: string | null;
  allergens?: string | null;
  ingredientName?: string | null;
  unit?: string | null;
  unitCost?: number;
  lineCost?: number;
  canMake?: boolean;
  productName?: string | null;
  productPrice?: number | null;
  createdAt: string;
}

export interface Shift {
  id: string;
  restaurantId: string;
  staffId: string;
  clockIn: string;
  clockOut: string | null;
  staffName?: string | null;
  staffRole?: string | null;
  createdAt: string;
}

export interface ShiftSchedule {
  id: string;
  restaurantId: string;
  staffId: string;
  scheduleDate: string;
  startTime: string;
  endTime: string;
  notes?: string | null;
  staffName?: string | null;
  createdAt: string;
}

export interface Cashup {
  id: string;
  restaurantId: string;
  shiftId: string | null;
  cashTotal: number;
  eftposTotal: number;
  bankTransferTotal: number;
  refunds: number;
  expenses: number;
  netSales: number;
  orderCount?: number;
  paymentBreakdown?: { method: string; amount: number }[];
  expenseList?: { description: string; amount: number }[];
  notes?: string | null;
  voided?: boolean;
  reopenedAt?: string | null;
  closedAt: string;
}

export interface Customer {
  id: string;
  restaurantId: string;
  name: string;
  phone: string | null;
  email: string | null;
  birthday?: string | null;
  notes?: string | null;
  loyaltyPoints: number;
  createdAt: string;
}

export interface LoyaltyTransaction {
  id: string;
  restaurantId: string;
  customerId: string;
  type: 'earned' | 'redeemed' | 'expired' | 'adjusted' | 'bonus';
  points: number;
  balanceAfter: number;
  description?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

export interface BroadcastMessage {
  id: string;
  restaurantId: string;
  senderId: string;
  senderName?: string | null;
  title: string;
  message: string;
  createdAt: string;
}

export interface Reward {
  id: string;
  restaurantId: string;
  name: string;
  points: number;
  description?: string | null;
  createdAt: string;
}

export interface Reservation {
  id: string;
  restaurantId: string;
  tableId: string | null;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  partySize: number;
  reservationDate: string;
  reservationTime: string;
  durationMinutes: number;
  status: string;
  notes: string | null;
  deposit?: number;
  createdAt: string;
}

export interface Promotion {
  id: string;
  restaurantId: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  discountType?: 'none' | 'percent' | 'amount';
  discountValue?: number;
  usageLimit?: number;
  usageCount?: number;
  placement?: 'banner' | 'menu';
  createdAt: string;
}

export interface Expense {
  id: string;
  restaurantId: string;
  category: string;
  amount: number;
  note: string | null;
  receiptUrl?: string | null;
  isRecurring?: boolean;
  frequency?: 'none' | 'weekly' | 'monthly' | 'annually';
  nextDue?: string | null;
  createdAt: string;
}

export interface ExpenseCategory {
  id: string;
  restaurantId: string;
  name: string;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  role: StaffRole;
  isActive: boolean;
  userId: string;
  fullName: string | null;
  email: string | null;
  lastActiveAt?: string | null;
  roleHistory?: { role: string; at: string; by: string | null }[];
}

export interface Restaurant {
  id: string;
  businessId: string;
  name: string;
  legalName?: string | null;
  taxId?: string | null;
  address: string;
  currency: string;
  logoUrl: string | null;
  faviconUrl?: string | null;
  coverImageUrl?: string | null;
  accentColor?: string | null;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  taxRate: number;
  loyaltyEnabled: boolean;
  loyaltyPointsPerKina: number;
  loyaltyKinaPerPoint: number;
  loyaltyMinPointsRedeem: number;
  onlineOrderingEnabled: boolean;
  onlineOrderOpen?: boolean;
  onlineMinOrder?: number;
  onlineDeliveryFee?: number;
  onlineBusinessHours?: string | null;
  createdAt: string;
}

export interface Business {
  id: string;
  name: string;
  ownerId: string;
  plan: PlanName;
  billingCycle: 'monthly' | 'annual';
  currentPeriodEnd: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface DashboardStats {
  todaySales: number;
  ordersToday: number;
  avgOrderValue: number;
  bestSeller: { name: string; qty: number } | null;
  salesTrend: { date: string; total: number }[];
  ordersByDay: { date: string; count: number }[];
  topProducts: { name: string; qty: number }[];
  paymentSplit: { method: string; amount: number }[];
  lowStock: { id: string; name: string; currentStock: number; reorderLevel: number; unit: string }[];
  productCount: number;
  categoryCount: number;
  recentOrders: {
    id: string; orderNumber: number; status: string; total: number; orderType: string;
    tableLabel: string | null; itemCount: number; createdAt: string;
  }[];
  openOrders: { open: number; sent_to_kitchen: number; preparing: number; ready: number; total: number };
  salesByCategory: { category: string; total: number }[];
  hourlySales: { hour: number; total: number }[];
  reservationsToday: {
    id: string; customerName: string; reservationTime: string; partySize: number; status: string;
  }[];
  staffOnShift: { id: string; role: string | null; name: string | null; clockIn: string }[];
  trend: {
    salesToday: number; salesYesterday: number; salesDeltaPct: number;
    ordersToday: number; ordersYesterday: number; ordersDeltaPct: number;
  };
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
}