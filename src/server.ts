// src/server.ts
import { buildApp } from './app.js';
import { env } from './core/config/env.js';
import { closeDb } from './db/client.js';
import { closeQueues } from './jobs/queues.js';

const app = await buildApp();

const shutdown = async (signal: string): Promise<void> => {
  app.log.info(`${signal} received, shutting down`);
  try {
    await app.close();
    await closeQueues();
    await closeDb();
    process.exit(0);
  } catch (error) {
    app.log.error(error, 'error during shutdown');
    process.exit(1);
  }
};

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

try {
  await app.listen({ port: env.PORT, host: '0.0.0.0' });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
