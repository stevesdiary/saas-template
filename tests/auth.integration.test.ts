// tests/auth.integration.test.ts
// Integration test against a real Postgres via Testcontainers.
// Requires Docker running locally. This is the template's default
// testing style: real DB, real queries, no mocked repositories.
import { execSync } from 'node:child_process';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from '../src/app.js';

let container: StartedPostgreSqlContainer;
let app: App;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  process.env.DATABASE_URL = container.getConnectionUri();
  process.env.NODE_ENV = 'test';
  process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_dummy';

  execSync('npx drizzle-kit migrate', {
    env: { ...process.env },
    stdio: 'inherit',
  });

  const { buildApp } = await import('../src/app.js');
  app = await buildApp();
}, 120_000);

afterAll(async () => {
  await app?.close();
  await container?.stop();
});

describe('POST /api/v1/auth/register', () => {
  it('registers a user, creates a tenant, returns tokens', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'stephen@example.com',
        password: 'a-strong-password',
        fullName: 'Stephen Oyeyemi',
        tenantName: 'Acme Estates',
        tenantSlug: 'acme-estates',
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.accessToken).toBeTruthy();
    expect(body.tenant.role).toBe('owner');
  });

  it('rejects a duplicate email', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'stephen@example.com',
        password: 'a-strong-password',
        fullName: 'Stephen Again',
        tenantName: 'Other Estates',
        tenantSlug: 'other-estates',
      },
    });
    expect(response.statusCode).toBe(409);
  });

  it('rejects weak input with 422', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { email: 'not-an-email', password: 'short' },
    });
    expect(response.statusCode).toBe(422);
  });
});

describe('tenant scoping', () => {
  it('rejects unauthenticated access to tenant routes', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/tenants/me' });
    expect(response.statusCode).toBe(401);
  });
});

describe('refresh token rotation + reuse detection', () => {
  async function registerFresh() {
    const suffix = Math.random().toString(36).slice(2, 8);
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: `family-${suffix}@example.com`,
        password: 'a-strong-password',
        fullName: 'Family Test',
        tenantName: `Family ${suffix}`,
        tenantSlug: `family-${suffix}`,
      },
    });
    expect(response.statusCode).toBe(201);
    return response.json().refreshToken as string;
  }

  const refresh = (refreshToken: string) =>
    app.inject({ method: 'POST', url: '/api/v1/auth/refresh', payload: { refreshToken } });

  it('rotates a valid refresh token', async () => {
    const original = await registerFresh();
    const response = await refresh(original);
    expect(response.statusCode).toBe(200);
    expect(response.json().refreshToken).not.toBe(original);
  });

  it('revokes the whole family when a rotated token is replayed', async () => {
    const original = await registerFresh();

    // Legitimate rotation: original is now revoked, rotated is live.
    const rotatedToken = (await refresh(original)).json().refreshToken as string;

    // Replay the already-rotated original token: reuse detected.
    const replay = await refresh(original);
    expect(replay.statusCode).toBe(401);

    // The whole family is revoked, so the previously-live rotated token is dead too.
    const afterReuse = await refresh(rotatedToken);
    expect(afterReuse.statusCode).toBe(401);
  });

  it('rejects an unknown refresh token', async () => {
    const response = await refresh('not-a-real-token');
    expect(response.statusCode).toBe(401);
  });
});
