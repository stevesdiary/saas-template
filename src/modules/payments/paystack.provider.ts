// src/modules/payments/paystack.provider.ts
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../core/config/env.js';

export interface PaymentProvider {
  initialize(input: {
    email: string;
    amountMinor: number;
    currency: string;
    reference: string;
    metadata?: Record<string, unknown> | undefined;
  }): Promise<{ authorizationUrl: string; reference: string }>;
  verifyWebhookSignature(rawBody: string, signature: string | undefined): boolean;
}

const PAYSTACK_BASE = 'https://api.paystack.co';

export class PaystackProvider implements PaymentProvider {
  async initialize(input: {
    email: string;
    amountMinor: number;
    currency: string;
    reference: string;
    metadata?: Record<string, unknown> | undefined;
  }): Promise<{ authorizationUrl: string; reference: string }> {
    const response = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountMinor,
        currency: input.currency,
        reference: input.reference,
        metadata: input.metadata,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Paystack initialize failed (${response.status}): ${body}`);
    }

    const json = (await response.json()) as {
      data: { authorization_url: string; reference: string };
    };
    return { authorizationUrl: json.data.authorization_url, reference: json.data.reference };
  }

  verifyWebhookSignature(rawBody: string, signature: string | undefined): boolean {
    if (!signature) return false;
    const expected = createHmac('sha512', env.PAYSTACK_SECRET_KEY).update(rawBody).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
