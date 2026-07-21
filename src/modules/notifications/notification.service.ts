// src/modules/notifications/notification.service.ts
// Thin abstraction: one interface, one provider per channel.
// Deliberately NOT a routing engine. If you find yourself adding
// priority queues and fallback chains here, you are building a product.
import { smsQueue, emailQueue } from '../../jobs/queues.js';

export interface SendSmsInput {
  to: string; // E.164, e.g. +2348012345678
  message: string;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

export class NotificationService {
  async sendSms(input: SendSmsInput): Promise<void> {
    await smsQueue.add('send-sms', input, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
    });
  }

  async sendEmail(input: SendEmailInput): Promise<void> {
    await emailQueue.add('send-email', input, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
    });
  }
}

export const notifications = new NotificationService();
