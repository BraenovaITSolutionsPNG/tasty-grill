import type { NextFunction, Request, Response } from 'express';
import { RestaurantModel, BusinessModel } from '../models/index.js';
import { ApiError } from './error.js';
import { isRouteAllowedForPlan } from '../utils/plans.js';
import type { PlanName } from '../models/enums.js';

// Guards a router by the tenant's plan. `path` is a key in PLAN_GATED_ROUTES.
export function requirePlan(path: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenant) throw new ApiError(403, 'No restaurant context');
      const restaurant = await RestaurantModel.findById(req.tenant.restaurantId).lean();
      const business = restaurant ? await BusinessModel.findById(restaurant.businessId).lean() : null;
      const plan = (business?.plan as PlanName) ?? 'starter';
      if (!isRouteAllowedForPlan(path, plan)) {
        throw new ApiError(403, 'This feature is not available on your current plan');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}