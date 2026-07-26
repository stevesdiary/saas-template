// src/modules/auth/auth.service.ts
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import { and, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/client.js';
import { memberships, refreshTokens, tenants, users } from '../../db/schema.js';
import { env } from '../../core/config/env.js';
import { ConflictError, UnauthorizedError, BadRequestError } from '../../core/errors/app-error.js';
import type { AccessTokenPayload, MemberRole } from '../../core/plugins/auth.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

// The db handle or a transaction handle. issueTokens must run on the caller's
// transaction when there is one (register), otherwise the refresh-token insert
// runs on a separate pooled connection that cannot see the not-yet-committed
// user row and trips the user_id foreign key.
type DbExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export class AuthService {
  constructor(private readonly app: FastifyInstance) {}

  async register(input: RegisterInput) {
    const existingUser = await db.query.users.findFirst({ where: eq(users.email, input.email) });
    if (existingUser) throw new ConflictError('Email already registered');

    const existingTenant = await db.query.tenants.findFirst({
      where: eq(tenants.slug, input.tenantSlug),
    });
    if (existingTenant) throw new ConflictError('Tenant slug already taken');

    const passwordHash = await argon2.hash(input.password);

    return db.transaction(async (tx) => {
      const [tenant] = await tx
        .insert(tenants)
        .values({ name: input.tenantName, slug: input.tenantSlug })
        .returning();
      const [user] = await tx
        .insert(users)
        .values({ email: input.email, passwordHash, fullName: input.fullName })
        .returning();
      if (!tenant || !user) throw new Error('Registration insert failed');

      await tx.insert(memberships).values({ tenantId: tenant.id, userId: user.id, role: 'owner' });
      return this.issueTokens(
        { sub: user.id, tenantId: tenant.id, role: 'owner' },
        { user, tenant: { id: tenant.id, slug: tenant.slug } },
        undefined,
        tx,
      );
    });
  }

  async login(input: LoginInput) {
    const user = await db.query.users.findFirst({ where: eq(users.email, input.email) });
    // Verify against a dummy hash on unknown email to keep timing uniform.
    const valid = user
      ? await argon2.verify(user.passwordHash, input.password)
      : await argon2
          .verify('$argon2id$v=19$m=65536,t=3,p=4$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', input.password)
          .catch(() => false);
    if (!user || !valid || !user.isActive) throw new UnauthorizedError('Invalid credentials');

    const userMemberships = await db
      .select({
        tenantId: memberships.tenantId,
        role: memberships.role,
        slug: tenants.slug,
      })
      .from(memberships)
      .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
      .where(eq(memberships.userId, user.id));

    if (userMemberships.length === 0) throw new UnauthorizedError('No tenant membership');

    const target = input.tenantSlug
      ? userMemberships.find((m) => m.slug === input.tenantSlug)
      : userMemberships.length === 1
        ? userMemberships[0]
        : undefined;

    if (!target) {
      throw new BadRequestError('tenantSlug required', {
        tenants: userMemberships.map((m) => m.slug),
      });
    }

    return this.issueTokens(
      { sub: user.id, tenantId: target.tenantId, role: target.role as MemberRole },
      { user, tenant: { id: target.tenantId, slug: target.slug } },
    );
  }

  async refresh(rawToken: string) {
    const tokenHash = hashToken(rawToken);
    const stored = await db.query.refreshTokens.findFirst({
      where: eq(refreshTokens.tokenHash, tokenHash),
    });

    if (!stored) throw new UnauthorizedError('Invalid refresh token');

    // Reuse detection: a token that was already rotated (revoked) is being
    // replayed. That means either the legitimate client and an attacker both
    // hold copies, so we cannot trust the session. Revoke the entire family to
    // force re-authentication, invalidating any tokens the attacker minted.
    if (stored.revokedAt) {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.familyId, stored.familyId), isNull(refreshTokens.revokedAt)));
      throw new UnauthorizedError('Refresh token reuse detected');
    }

    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    const user = await db.query.users.findFirst({ where: eq(users.id, stored.userId) });
    if (!user || !user.isActive) throw new UnauthorizedError('Invalid refresh token');

    const membership = await db
      .select({ tenantId: memberships.tenantId, role: memberships.role, slug: tenants.slug })
      .from(memberships)
      .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
      .where(eq(memberships.userId, user.id))
      .limit(1);
    const target = membership[0];
    if (!target) throw new UnauthorizedError('No tenant membership');

    const result = await this.issueTokens(
      { sub: user.id, tenantId: target.tenantId, role: target.role as MemberRole },
      { user, tenant: { id: target.tenantId, slug: target.slug } },
      stored.familyId,
    );

    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date(), replacedByHash: hashToken(result.refreshToken) })
      .where(eq(refreshTokens.id, stored.id));

    return result;
  }

  async logout(rawToken: string): Promise<void> {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.tokenHash, hashToken(rawToken)));
  }

  // familyId ties a rotation chain together. New logins/registrations start a
  // fresh family; refreshes carry the existing family forward so reuse of any
  // link can revoke the whole chain.
  private async issueTokens(
    payload: AccessTokenPayload,
    context: {
      user: { id: string; email: string; fullName: string };
      tenant: { id: string; slug: string };
    },
    familyId: string = randomUUID(),
    executor: DbExecutor = db,
  ) {
    const accessToken = this.app.jwt.sign(payload);
    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await executor.insert(refreshTokens).values({
      userId: payload.sub,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: context.user.id,
        email: context.user.email,
        fullName: context.user.fullName,
      },
      tenant: { id: context.tenant.id, slug: context.tenant.slug, role: payload.role },
    };
  }
}
