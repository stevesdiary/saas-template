// src/core/plugins/security.ts
import fp from 'fastify-plugin';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { isProd } from '../config/env.js';

export default fp(async (app) => {
  await app.register(helmet, { global: true });
  await app.register(cors, {
    origin: isProd ? [/\.yourdomain\.com$/] : true, // TODO: set your production origins
    credentials: true,
  });
  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
  });
});
