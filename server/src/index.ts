import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env, assertEnv } from './config/env.js';
import { connectDb } from './config/db.js';
import { errorHandler, notFound } from './middleware/error.js';
import { setIo } from './realtime.js';

import { authRouter } from './routes/auth.js';
import { categoriesRouter } from './routes/categories.js';
import { productsRouter } from './routes/products.js';
import { tablesRouter } from './routes/tables.js';
import { ordersRouter } from './routes/orders.js';
import { kitchenRouter } from './routes/kitchen.js';
import { dashboardRouter } from './routes/dashboard.js';
import { restaurantsRouter } from './routes/restaurants.js';
import { inventoryRouter } from './routes/inventory.js';
import { recipesRouter } from './routes/recipes.js';
import { shiftsRouter } from './routes/shifts.js';
import { cashupRouter } from './routes/cashup.js';
import { staffRouter } from './routes/staff.js';
import { reportsRouter } from './routes/reports.js';
import { loyaltyRouter } from './routes/loyalty.js';
import { reservationsRouter } from './routes/reservations.js';
import { promotionsRouter } from './routes/promotions.js';
import { accountingRouter } from './routes/accounting.js';
import { onlineOrderSettingsRouter } from './routes/online-order-settings.js';
import { digitalMenuRouter } from './routes/digital-menu.js';
import { yearEndCloseRouter } from './routes/year-end-close.js';
import { publicRouter } from './routes/public.js';
import { siteContentRouter } from './routes/site-content.js';
import { uploadsRouter } from './routes/uploads.js';
import { notificationsRouter, messagesRouter } from './routes/notifications.js';
import { adminRouter } from './routes/admin.js';
import { ownerRouter } from './routes/owner.js';
import { broadcastRouter } from './routes/broadcast.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Simple in-memory fixed-window rate limiter (per IP).
function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; ts: number }>();
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now - entry.ts > windowMs) {
      hits.set(key, { count: 1, ts: now });
      next();
      return;
    }
    entry.count += 1;
    if (entry.count > max) {
      res.status(429).json({ error: 'Too many requests, please slow down' });
      return;
    }
    next();
  };
}

async function bootstrapInMemoryDb(): Promise<void> {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const nodePath = await import('node:path');
  const nodeFs = await import('node:fs');
  const tmpDir = nodePath.join(process.cwd(), '.tmp');
  if (!nodeFs.existsSync(tmpDir)) nodeFs.mkdirSync(tmpDir, { recursive: true });
  process.env.TEMP = tmpDir;
  process.env.TMP = tmpDir;
  const mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongod.getUri();
  console.log(`[dev] in-memory MongoDB ready at ${mongod.getUri()}`);
  const { runSeed } = await import('./seed/seed.js');
  await runSeed();
  (globalThis as any).__mongod = mongod;
}

async function main() {
  assertEnv();
  if (!process.env.MONGODB_URI) {
    await bootstrapInMemoryDb();
  }
  await connectDb();

  const app = express();
  app.set('trust proxy', 1);
  app.use(cors({ origin: env.corsOrigin ? env.corsOrigin.split(',').map((s) => s.trim()).filter(Boolean) : true }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded images.
  const uploadsDir = path.resolve(__dirname, '../uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.use('/api/auth', rateLimit(30, 60_000), authRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/tables', tablesRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/kitchen', kitchenRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/restaurants', restaurantsRouter);
  app.use('/api/inventory', inventoryRouter);
  app.use('/api/recipes', recipesRouter);
  app.use('/api/shifts', shiftsRouter);
  app.use('/api/cashup', cashupRouter);
  app.use('/api/staff', staffRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/loyalty', loyaltyRouter);
  app.use('/api/reservations', reservationsRouter);
  app.use('/api/promotions', promotionsRouter);
  app.use('/api/accounting', accountingRouter);
  app.use('/api/online-order-settings', onlineOrderSettingsRouter);
  app.use('/api/digital-menu', digitalMenuRouter);
  app.use('/api/year-end-close', yearEndCloseRouter);
  app.use('/api/public', publicRouter);
  app.use('/api/site-content', siteContentRouter);
  app.use('/api/upload', uploadsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/messages', messagesRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/owner', ownerRouter);
  app.use('/api/broadcasts', broadcastRouter);

  // Serve the built Angular client (if present) so a single service can host
  // both the API and the SPA (used for Render.com / single-service deploys).
  const candidateDirs = [
    path.resolve(__dirname, '../../client/dist/tasty-grill/browser'),
    path.resolve(__dirname, '../../client/dist/tasty-grill'),
    path.resolve(process.cwd(), 'client/dist/tasty-grill/browser'),
    path.resolve(process.cwd(), 'client/dist/tasty-grill'),
    path.resolve(process.cwd(), '../client/dist/tasty-grill/browser'),
    path.resolve(process.cwd(), '../client/dist/tasty-grill'),
  ];
  const clientDir = candidateDirs.find((d) => fs.existsSync(path.join(d, 'index.html'))) ?? candidateDirs[0];
  console.log(`[server] clientDir candidates=${candidateDirs.join(' | ')} chosen=${clientDir} exists=${fs.existsSync(clientDir)}`);
  if (fs.existsSync(path.join(clientDir, 'index.html'))) {
    app.use(express.static(clientDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      const indexFile = path.join(clientDir, 'index.html');
      if (fs.existsSync(indexFile)) return res.sendFile(indexFile);
      next();
    });
  } else {
    console.log('[server] client build not found; SPA will not be served');
  }

  app.use(notFound);
  app.use(errorHandler);

  const server = http.createServer(app);
  const io = new SocketIOServer(server, { cors: { origin: '*' } });
  setIo(io);

  // Authenticated clients join their restaurant's room to receive order updates.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    const restaurantId = socket.handshake.auth?.restaurantId as string | undefined;
    if (!token || !restaurantId) return next(new Error('unauthorized'));
    try {
      const payload = jwt.verify(token, env.jwtSecret) as { sub: string };
      socket.data.userId = payload.sub;
      socket.data.restaurantId = restaurantId;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`restaurant:${socket.data.restaurantId}`);
  });

  server.listen(env.port, () => {
    console.log(`[server] Tasty Grill API listening on http://localhost:${env.port}`);
  });
}

main().catch((err) => {
  console.error('[fatal] failed to start server', err);
  process.exit(1);
});