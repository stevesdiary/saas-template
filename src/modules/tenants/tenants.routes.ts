// src/modules/tenants/tenants.routes.ts
// Example of a protected, tenant-scoped, role-gated module.
// Copy this shape for every new feature module.
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { tenants } from '../../db/schema.js';
import { NotFoundError } from '../../core/errors/app-error.js';

const tenantResponse = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  status: z.enum(['trial', 'active', 'past_due', 'suspended']),
});

const updateTenantSchema = z.object({
  name: z.string().min(2).max(160).optional(),
});

export async function tenantRoutes(app: FastifyInstance): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();

  // Every route in this module requires a valid access token.
  r.addHook('onRequest', app.authenticate);

  r.get('/me', { schema: { response: { 200: tenantResponse } } }, async (request) => {
    // request.tenantId comes from the JWT. Never trust a tenant id from the body.
    const tenant = await db.query.tenants.findFirst({
      where: eq(tenants.id, request.tenantId),
    });
    if (!tenant) throw new NotFoundError('Tenant', request.tenantId);
    return tenant;
  });

  r.patch(
    '/me',
    {
      preHandler: app.requireRole('admin', 'owner'),
      schema: { body: updateTenantSchema, response: { 200: tenantResponse } },
    },
    async (request) => {
      const [updated] = await db
        .update(tenants)
        .set({ ...request.body, updatedAt: new Date() })
        .where(eq(tenants.id, request.tenantId))
        .returning();
      if (!updated) throw new NotFoundError('Tenant', request.tenantId);
      return updated;
    },
  );
}
