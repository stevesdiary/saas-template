// src/modules/payments/payments.routes.ts
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { payments, webhookEvents, tenants } from '../../db/schema.js';
import { PaystackProvider } from './paystack.provider.js';
import { UnauthorizedError } from '../../core/errors/app-error.js';

const initializeSchema = z.object({
  amountMinor: z.number().int().positive(), // kobo
  currency: z.literal('NGN').default('NGN'),
  email: z.string().email(),
  metadata: z.record(z.unknown()).optional(),
});

export async function paymentRoutes(app: FastifyInstance): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const provider = new PaystackProvider();

  r.post(
    '/initialize',
    { onRequest: app.authenticate, schema: { body: initializeSchema } },
    async (request) => {
      const reference = `pay_${randomUUID()}`;
      await db.insert(payments).values({
        tenantId: request.tenantId,
        reference,
        amountMinor: request.body.amountMinor,
        currency: request.body.currency,
        customerEmail: request.body.email,
      });
      const result = await provider.initialize({
        email: request.body.email,
        amountMinor: request.body.amountMinor,
        currency: request.body.currency,
        reference,
        ...(request.body.metadata ? { metadata: request.body.metadata } : {}),
      });
      return result;
    },
  );

  // Webhook: raw body needed for HMAC verification.
  r.post(
    '/webhook/paystack',
    {
      config: { rawBody: true, rateLimit: false },
    },
    async (request, reply) => {
      const rawBody = request.rawBody;
      const signature = request.headers['x-paystack-signature'] as string | undefined;

      if (typeof rawBody !== 'string' || !provider.verifyWebhookSignature(rawBody, signature)) {
        throw new UnauthorizedError('Invalid webhook signature');
      }

      const event = JSON.parse(rawBody) as {
        event: string;
        data: { id: number; reference: string; paid_at?: string; status: string };
      };

      // Idempotency: skip events we have already processed.
      const eventId = String(event.data.id);
      const inserted = await db
        .insert(webhookEvents)
        .values({ provider: 'paystack', eventId, eventType: event.event })
        .onConflictDoNothing()
        .returning();
      if (inserted.length === 0) {
        return reply.status(200).send({ received: true, duplicate: true });
      }

      if (event.event === 'charge.success') {
        const [payment] = await db
          .update(payments)
          .set({
            status: 'success',
            paidAt: event.data.paid_at ? new Date(event.data.paid_at) : new Date(),
            providerPayload: event.data as unknown as Record<string, unknown>,
          })
          .where(eq(payments.reference, event.data.reference))
          .returning();

        if (payment) {
          await db
            .update(tenants)
            .set({ status: 'active', updatedAt: new Date() })
            .where(eq(tenants.id, payment.tenantId));
        }
      }

      return reply.status(200).send({ received: true });
    },
  );
}
