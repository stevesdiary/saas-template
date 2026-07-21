// src/modules/auth/auth.routes.ts
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { AuthService } from './auth.service.js';
import {
  authTokensResponse,
  loginSchema,
  refreshSchema,
  registerSchema,
} from './auth.schemas.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const service = new AuthService(app);

  r.post(
    '/register',
    {
      schema: { body: registerSchema, response: { 201: authTokensResponse } },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => reply.status(201).send(await service.register(request.body)),
  );

  r.post(
    '/login',
    {
      schema: { body: loginSchema, response: { 200: authTokensResponse } },
      config: { rateLimit: { max: 15, timeWindow: '1 minute' } },
    },
    async (request) => service.login(request.body),
  );

  r.post(
    '/refresh',
    { schema: { body: refreshSchema, response: { 200: authTokensResponse } } },
    async (request) => service.refresh(request.body.refreshToken),
  );

  r.post('/logout', { schema: { body: refreshSchema } }, async (request, reply) => {
    await service.logout(request.body.refreshToken);
    return reply.status(204).send();
  });
}
