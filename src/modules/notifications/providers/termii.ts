// src/modules/notifications/providers/termii.ts
import { env } from '../../../core/config/env.js';

export async function sendSmsViaTermii(to: string, message: string): Promise<void> {
  if (!env.TERMII_API_KEY || !env.TERMII_SENDER_ID) {
    throw new Error('Termii is not configured (TERMII_API_KEY, TERMII_SENDER_ID)');
  }
  const response = await fetch('https://api.ng.termii.com/api/sms/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: env.TERMII_API_KEY,
      to,
      from: env.TERMII_SENDER_ID,
      sms: message,
      type: 'plain',
      channel: 'generic',
    }),
  });
  if (!response.ok) {
    throw new Error(`Termii send failed (${response.status}): ${await response.text()}`);
  }
}
