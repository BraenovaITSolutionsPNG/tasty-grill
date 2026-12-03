import type { StaffRole, PlanName } from '../models/enums.js';
import { isRouteAllowedForPlan } from './plans.js';

export type { StaffRole };

export const ALL_ROUTES = [
  '/dashboard',
  '/pos',
  '/orders',
  '/products',
  '/categories',
  '/tables',
  '/kitchen',
  '/inventory',
  '/recipes',
  '/reports',
  '/accounting',
  '/owner',
  '/loyalty',
  '/cashup',
  '/staff',
  '/shifts',
  '/digital-menu',
  '/promotions',
  '/bills',
  '/settings',
  '/messages',
  '/year-end-close',
  '/reservations',
  '/online-order-settings',
];

export const ROLE_ROUTES: Record<StaffRole, string[]> = {
  owner: ALL_ROUTES,
  manager: [
    '/dashboard',
    '/pos',
    '/orders',
    '/products',
    '/categories',
    '/tables',
    '/kitchen',
    '/inventory',
    '/recipes',
    '/reports',
    '/accounting',
    '/loyalty',
    '/cashup',
    '/digital-menu',
    '/promotions',
    '/bills',
    '/settings',
    '/messages',
    '/year-end-close',
    '/reservations',
    '/online-order-settings',
  ],
  cashier: ['/dashboard', '/pos', '/orders', '/bills'],
  kitchen: ['/dashboard', '/orders', '/kitchen'],
  waiter: ['/dashboard', '/pos', '/orders'],
};

export function canAccess(role: StaffRole, path: string, plan?: PlanName): boolean {
  if (!(ROLE_ROUTES[role]?.includes(path) ?? false)) return false;
  if (plan && !isRouteAllowedForPlan(path, plan)) return false;
  return true;
}