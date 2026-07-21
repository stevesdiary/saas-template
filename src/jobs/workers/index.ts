// src/jobs/workers/index.ts
// Run as a separate process: npm run worker
import { Worker } from 'bullmq';
import { redisConnection } from '../queues.js';
import { sendSmsViaTermii } from '../../modules/notifications/providers/termii.js';
import { sendEmailViaResend } from '../../modules/notifications/providers/resend.js';
import type { SendEmailInput, SendSmsInput } from '../../modules/notifications/notification.service.js';

const smsWorker = new Worker<SendSmsInput>(
  'sms',
  async (job) => sendSmsViaTermii(job.data.to, job.data.message),
  { connection: redisConnection, concurrency: 5 },
);

const emailWorker = new Worker<SendEmailInput>(
  'email',
  async (job) => sendEmailViaResend(job.data.to, job.data.subject, job.data.html),
  { connection: redisConnection, concurrency: 10 },
);

for (const worker of [smsWorker, emailWorker]) {
  worker.on('failed', (job, error) => {
    console.error(`[worker:${worker.name}] job ${job?.id} failed:`, error.message);
  });
}

const shutdown = async (): Promise<void> => {
  await Promise.all([smsWorker.close(), emailWorker.close()]);
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

console.log('Workers running: sms, email');
