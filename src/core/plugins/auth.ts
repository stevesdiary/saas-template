// src/core/plugins/auth.ts
// JWT auth + tenant context + RBAC in one plugin.
// Tenant resolution strategy: JWT claim is primary (mobile-first).
// Subdomain resolution can be added as a separate optional plugin later.
import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';

export type MemberRole = 'owner' | 'admin' | 'staff' | 'member';

export interface AccessTokenPayload {
  sub: string; // user id
  tenantId: string;
  role: MemberRole;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireRole: (...roles: MemberRole[]) => (request: FastifyRequest) => Promise<void>;
  }
  interface FastifyRequest {
    tenantId: string;
  }
}

const ROLE_RANK: Record<MemberRole, number> = { owner: 3, admin: 2, staff: 1, member: 0 };

export default fp(async (app) => {
  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.JWT_ACCESS_TTL },
  });

  app.decorateRequest('tenantId', '');

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      await request.jwtVerify();
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
    request.tenantId = request.user.tenantId;
  });

  app.decorate('requireRole', (...roles: MemberRole[]) => {
    const minRank = Math.min(...roles.map((r) => ROLE_RANK[r]));
    return async (request: FastifyRequest) => {
      if (ROLE_RANK[request.user.role] < minRank) {
        throw new ForbiddenError(`Requires one of: ${roles.join(', ')}`);
      }
    };
  });
});
