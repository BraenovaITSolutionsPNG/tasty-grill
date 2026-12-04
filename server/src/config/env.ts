import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load the repo-root .env (one level above server/)
config({ path: path.resolve(__dirname, '../../.env') });
config();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/tasty-grill',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-insecure-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  // Comma-separated allowed CORS origins; empty = allow all (dev only).
  corsOrigin: process.env.CORS_ORIGIN ?? '',
} as const;

export function assertEnv(): void {
  if (env.nodeEnv === 'production' && env.jwtSecret === 'dev-insecure-secret-change-me') {
    throw new Error('JWT_SECRET must be set in production');
  }
}