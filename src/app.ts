// src/app.ts
// buildApp() is separated from listen() so tests can spin the app
// without binding a port.
import Fastify from 'fastify';
import rawBody from 'fastify-raw-body';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { env, isProd, isTest } from './core/config/env.js';
import { registerErrorHandler } from './core/errors/error-handler.js';
import authPlugin from './core/plugins/auth.js';
import securityPlugin from './core/plugins/security.js';
import observabilityPlugin from './core/plugins/observability.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { tenantRoutes } from './modules/tenants/tenants.routes.js';
import { paymentRoutes } from './modules/payments/payments.routes.js';

export async function buildApp() {
  const loggerOptions = isProd
    ? {
        level: 'info',
        redact: ['req.headers.authorization', '*.password', '*.passwordHash'],
      }
    : {
        level: 'debug',
        transport: { target: 'pino-pretty', options: { colorize: true } },
        redact: ['req.headers.authorization', '*.password', '*.passwordHash'],
      };

  const app = Fastify({
    logger: isTest ? false : loggerOptions,
    trustProxy: true, // running behind a reverse proxy on the VPS
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(rawBody, { field: 'rawBody', global: false, runFirst: true });
  await app.register(securityPlugin);
  await app.register(authPlugin);
  await app.register(observabilityPlugin);
  registerErrorHandler(app);

  await app.register(authRoutes, { prefix: '/api/v1/auth' });
  await app.register(tenantRoutes, { prefix: '/api/v1/tenants' });
  await app.register(paymentRoutes, { prefix: '/api/v1/payments' });

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
export { env };
