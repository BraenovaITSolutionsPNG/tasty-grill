import { MongoMemoryReplSet } from 'mongodb-memory-server';
import path from 'node:path';
import fs from 'node:fs';

// Use a project-local temp dir for the in-memory MongoDB data (the system
// temp drive may be full or read-only).
const tmpDir = path.join(process.cwd(), '.tmp');
if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
process.env.TEMP = tmpDir;
process.env.TMP = tmpDir;

// Dev launcher: boots an in-memory MongoDB replica set, points the API at it,
// then starts the Express server. Data lives in memory (resets on restart).
async function main() {
  const mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongod.getUri();
  process.env.PORT = process.env.PORT ?? '4000';
  process.env.NODE_ENV = 'development';
  console.log(`[dev] in-memory MongoDB ready at ${mongod.getUri()}`);

  // Seed demo accounts into the fresh in-memory database.
  const { runSeed } = await import('./seed/seed.js');
  await runSeed();

  await import('./index.js');

  const shutdown = async () => {
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[dev] failed to start', err);
  process.exit(1);
});