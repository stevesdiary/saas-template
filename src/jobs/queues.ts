// src/jobs/queues.ts
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../core/config/env.js';

export const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null, // required by BullMQ
});

export const smsQueue = new Queue('sms', { connection: redisConnection });
export const emailQueue = new Queue('email', { connection: redisConnection });

export async function closeQueues(): Promise<void> {
  await Promise.all([smsQueue.close(), emailQueue.close()]);
  redisConnection.disconnect();
}
