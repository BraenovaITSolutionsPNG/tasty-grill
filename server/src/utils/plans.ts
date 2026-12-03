import type { PlanName, BillingCycle, StaffRole } from '../models/enums.js';

export const PLAN_PRICES: Record<PlanName, Record<BillingCycle, number>> = {
  starter: { monthly: 500, annual: 5000 },
  business: { monthly: 1500, annual: 15000 },
  professional: { monthly: 2500, annual: 25000 },
};

export const PLAN_LABELS: Record<PlanName, string> = {
  starter: 'Starter',
  business: 'Business',
  professional: 'Professional',
};

export const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: 'Monthly',
  annual: 'Annual',
};

export function planPrice(plan: PlanName, cycle: BillingCycle): number {
  return PLAN_PRICES[plan][cycle];
}

export function planPeriodEnd(start: Date | string, cycle: BillingCycle): Date {
  const d = new Date(start);
  if (Number.isNaN(d.getTime())) return new Date();
  if (cycle === 'annual') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

// Roles assignable on each plan. Starter is owner-only.
export const PLAN_ROLES: Record<PlanName, StaffRole[]> = {
  starter: ['owner'],
  business: ['owner', 'manager', 'cashier'],
  professional: ['owner', 'manager', 'cashier', 'kitchen', 'waiter'],
};

// Routes gated by plan in addition to role.
export const PLAN_GATED_ROUTES: Record<string, PlanName[]> = {
  '/digital-menu': ['business', 'professional'],
  '/promotions': ['business', 'professional'],
  '/accounting': ['business', 'professional'],
  '/loyalty': ['business', 'professional'],
  '/online-order-settings': ['business', 'professional'],
};

export function isRoleAllowedForPlan(role: StaffRole, plan: PlanName): boolean {
  return PLAN_ROLES[plan]?.includes(role) ?? false;
}

export function isRouteAllowedForPlan(path: string, plan: PlanName): boolean {
  const allowed = PLAN_GATED_ROUTES[path];
  if (!allowed) return true;
  return allowed.includes(plan);
}

export function assignableRolesForPlan(plan: PlanName): StaffRole[] {
  return PLAN_ROLES[plan].filter((r) => r !== 'owner');
}

export function planHasFeature(plan: PlanName, feature: string): boolean {
  // Features gated by plan. Anything not listed is available to all plans.
  const gated: Record<string, PlanName[]> = {
    digital_menu: ['business', 'professional'],
    promotions: ['business', 'professional'],
    accounting: ['business', 'professional'],
    loyalty: ['business', 'professional'],
    online_ordering: ['business', 'professional'],
  };
  const allowed = gated[feature];
  if (!allowed) return true;
  return allowed.includes(plan);
}