import path from 'node:path';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const port = Number(process.env.LOCAL_PG_PORT || 5433);
const host = process.env.LOCAL_PG_HOST || '127.0.0.1';
const dataDir = path.resolve(process.cwd(), 'data', 'pgdata');

fs.mkdirSync(dataDir, { recursive: true });

async function start() {
  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    port,
    host,
  });

  await server.start();
  console.log(`[EventPulse Local PostgreSQL] Listening on postgresql://postgres:postgres@${host}:${port}/postgres?sslmode=disable`);
  console.log(`[EventPulse Local PostgreSQL] Data directory: ${dataDir}`);

  const shutdown = async () => {
    console.log('\n[EventPulse Local PostgreSQL] Shutting down gracefully...');
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[EventPulse Local PostgreSQL] Failed to start:', err);
  process.exit(1);
});
