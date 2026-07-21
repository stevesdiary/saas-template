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
