import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { StaffModel, UserModel } from '../models/index.js';
import type { StaffRole } from '../models/enums.js';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string | null;
  isPlatformAdmin: boolean;
}

export interface TenantContext {
  restaurantId: string;
  role: StaffRole;
  staffId?: string;
}

// Augment Express Request with our auth data.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      tenant?: TenantContext;
    }
  }
}

export interface JwtPayload {
  sub: string;
  email: string;
}

export function signToken(user: AuthUser): string {
  const payload: JwtPayload = { sub: user.id, email: user.email };
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn } as jwt.SignOptions);
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.jwtSecret) as JwtPayload;
    req.authUser = {
      id: payload.sub,
      email: payload.email,
      fullName: null,
      isPlatformAdmin: false,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Loads the full user profile (including platform-admin flag) onto the request.
export async function loadUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const user = await UserModel.findById(req.authUser.id).lean();
  if (!user) {
    res.status(401).json({ error: 'User not found' });
    return;
  }
  req.authUser = {
    id: String(user._id),
    email: user.email,
    fullName: user.fullName ?? null,
    isPlatformAdmin: user.isPlatformAdmin,
  };
  next();
}

// Resolves the active restaurant + role for the signed-in user.
// Accepts ?restaurantId= or the x-restaurant-id header; falls back to the
// user's first active membership.
export async function resolveTenant(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const requested =
    (req.query.restaurantId as string | undefined) ??
    (req.headers['x-restaurant-id'] as string | undefined);

  const memberships = await StaffModel.find({ userId: req.authUser.id, isActive: true }).lean();
  if (memberships.length === 0) {
    res.status(403).json({ error: 'No active restaurant membership' });
    return;
  }

  const membership = requested
    ? memberships.find((m) => String(m.restaurantId) === requested)
    : memberships[0];

  if (!membership) {
    res.status(403).json({ error: 'You do not have access to this restaurant' });
    return;
  }

  req.tenant = {
    restaurantId: String(membership.restaurantId),
    role: membership.role as StaffRole,
    staffId: String(membership._id),
  };
  StaffModel.updateOne({ _id: membership._id }, { $set: { lastActiveAt: new Date() } }).catch(() => undefined);
  next();
}

// Guards a route by allowed roles (and optionally plan-gated routes).
export function requireRole(...roles: StaffRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      res.status(403).json({ error: 'No restaurant context' });
      return;
    }
    if (!roles.includes(req.tenant.role)) {
      res.status(403).json({ error: 'You do not have permission for this action' });
      return;
    }
    next();
  };
}

export function requirePlatformAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser?.isPlatformAdmin) {
    res.status(403).json({ error: 'Forbidden: platform admin only' });
    return;
  }
  next();
}