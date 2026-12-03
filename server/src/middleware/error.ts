import type { NextFunction, Request, Response } from 'express';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function notFound(req: Request, res: Response): void {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // Mongoose validation / cast errors
  if (err && typeof err === 'object' && 'name' in err) {
    const name = (err as { name: string }).name;
    if (name === 'ValidationError') {
      res.status(400).json({ error: (err as Error).message });
      return;
    }
    if (name === 'CastError') {
      console.error('[error] CastError', (err as { message?: string }).message);
      res.status(400).json({ error: 'Invalid identifier' });
      return;
    }
    // Duplicate key (unique index)
    if ((err as { code?: number }).code === 11000) {
      res.status(409).json({ error: 'A record with those details already exists' });
      return;
    }
  }
  console.error('[error]', err);
  res.status(500).json({ error: 'Internal server error' });
}

// Wraps an async route handler so thrown errors reach the error middleware.
import type { RequestHandler } from 'express';
export function asyncHandler(fn: RequestHandler): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}