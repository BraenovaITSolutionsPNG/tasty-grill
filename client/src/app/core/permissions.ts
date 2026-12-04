import type { StaffRole } from './models';

export const ALL_ROUTES = [
  '/dashboard', '/pos', '/orders', '/products', '/categories', '/tables', '/kitchen',
  '/inventory', '/recipes', '/reports', '/accounting', '/owner', '/loyalty', '/cashup',
  '/staff', '/shifts', '/digital-menu', '/promotions', '/bills', '/settings', '/messages',
  '/year-end-close', '/reservations', '/online-order-settings', '/broadcast',
];

export const ROLE_ROUTES: Record<StaffRole, string[]> = {
  owner: ALL_ROUTES,
  manager: [
    '/dashboard', '/pos', '/orders', '/products', '/categories', '/tables', '/kitchen',
    '/inventory', '/recipes', '/reports', '/accounting', '/loyalty', '/cashup', '/shifts',
    '/digital-menu', '/promotions', '/bills', '/settings', '/messages',
    '/year-end-close', '/reservations', '/online-order-settings', '/broadcast',
  ],
  cashier: ['/dashboard', '/pos', '/orders', '/bills', '/broadcast'],
  kitchen: ['/dashboard', '/orders', '/kitchen', '/broadcast'],
  waiter: ['/dashboard', '/pos', '/orders', '/broadcast'],
};

export function canAccess(role: StaffRole, path: string): boolean {
  return ROLE_ROUTES[role]?.includes(path) ?? false;
}

export const NAV_ITEMS: { path: string; label: string }[] = [
  { path: '/dashboard', label: 'Dashboard' },
  { path: '/pos', label: 'POS' },
  { path: '/orders', label: 'Orders' },
  { path: '/kitchen', label: 'Kitchen' },
  { path: '/tables', label: 'Tables' },
  { path: '/products', label: 'Products' },
  { path: '/categories', label: 'Categories' },
  { path: '/inventory', label: 'Inventory' },
  { path: '/recipes', label: 'Recipes' },
  { path: '/bills', label: 'Bills' },
  { path: '/cashup', label: 'Cashup' },
  { path: '/reports', label: 'Reports' },
  { path: '/accounting', label: 'Accounting' },
  { path: '/loyalty', label: 'Loyalty' },
  { path: '/reservations', label: 'Reservations' },
  { path: '/promotions', label: 'Promotions' },
  { path: '/digital-menu', label: 'Digital Menu' },
  { path: '/online-order-settings', label: 'Online Ordering' },
  { path: '/staff', label: 'Staff' },
  { path: '/shifts', label: 'Shifts' },
  { path: '/messages', label: 'Messages' },
  { path: '/broadcast', label: 'Broadcast' },
  { path: '/year-end-close', label: 'Year-End Close' },
  { path: '/settings', label: 'Settings' },
  { path: '/owner', label: 'Owner' },
];