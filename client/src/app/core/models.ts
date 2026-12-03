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
  sortOrder: number;
  createdAt: string;
}

export interface Product {
  id: string;
  restaurantId: string;
  categoryId: string | null;
  name: string;
  price: number;
  imageUrl: string | null;
  ingredients: string | null;
  prepTime: number;
  isActive: boolean;
  sortOrder: number;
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
  orderType: 'dine_in' | 'takeaway';
  source: 'pos' | 'self_service';
  subtotal: number;
  tax: number;
  total: number;
  createdBy: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payments: Payment[];
}

export interface DiningTable {
  id: string;
  restaurantId: string;
  label: string;
  status: 'available' | 'occupied' | 'reserved';
  capacity: number;
  positionX: number;
  positionY: number;
  createdAt: string;
}

export interface Ingredient {
  id: string;
  restaurantId: string;
  name: string;
  unit: string;
  currentStock: number;
  reorderLevel: number;
  createdAt: string;
}

export interface Recipe {
  id: string;
  restaurantId: string;
  productId: string;
  ingredientId: string;
  quantityRequired: number;
  ingredientName?: string | null;
  createdAt: string;
}

export interface Shift {
  id: string;
  restaurantId: string;
  staffId: string;
  clockIn: string;
  clockOut: string | null;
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
  closedAt: string;
}

export interface Customer {
  id: string;
  restaurantId: string;
  name: string;
  phone: string | null;
  email: string | null;
  loyaltyPoints: number;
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
  createdAt: string;
}

export interface Expense {
  id: string;
  restaurantId: string;
  category: string;
  amount: number;
  note: string | null;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  role: StaffRole;
  isActive: boolean;
  userId: string;
  fullName: string | null;
  email: string | null;
}

export interface Restaurant {
  id: string;
  businessId: string;
  name: string;
  address: string;
  currency: string;
  logoUrl: string | null;
  taxRate: number;
  loyaltyEnabled: boolean;
  loyaltyPointsPerKina: number;
  loyaltyKinaPerPoint: number;
  loyaltyMinPointsRedeem: number;
  onlineOrderingEnabled: boolean;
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
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
}