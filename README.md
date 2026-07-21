# SaaS Template (Multi-Tenant)

Production-grade backend starter for multi-tenant SaaS. Clone, rename, build.

**Stack:** Fastify 5 · Drizzle ORM · PostgreSQL · Redis/BullMQ · Zod · Vitest + Testcontainers · TypeScript (strict, NodeNext).

## What's baked in

- **Multi-tenancy**: shared-schema with `tenant_id` scoping. Tenant resolved from the JWT claim (mobile-first). Subdomain resolution can be added later as an optional plugin.
- **Auth + RBAC**: JWT access tokens plus rotating refresh tokens (hashed at rest). Roles (`owner > admin > staff > member`) read from the `memberships` table, not the user record. A user can belong to many tenants.
- **Payments**: Paystack module behind a `PaymentProvider` interface. Webhook handler verifies the HMAC signature and is idempotent via a `webhook_events` ledger.
- **Notifications**: `NotificationService` queues jobs; Termii (SMS/WhatsApp) and Resend (email) run in a separate worker process. Deliberately not a routing engine.
- **Observability**: `/health`, `/ready` (DB ping), `/metrics` (Prometheus).
- **Hardening**: helmet, CORS, rate limiting, env validated at boot (crashes loudly on missing vars), central error handler, graceful shutdown.

## Quick Start

```bash
node scripts/init.mjs my-new-project   # renames package, generates .env + JWT_SECRET, self-deletes
npm install
docker compose up -d                   # Postgres + Redis
npm run db:migrate                     # apply migrations
npm run dev                            # API on :3000
npm run worker                         # notification workers (separate terminal)
```

## Environment

| Var | Required | Notes |
|---|---|---|
| `NODE_ENV` | no | `development` \| `test` \| `production` |
| `PORT` | no | default 3000 |
| `DATABASE_URL` | yes | Postgres connection string |
| `REDIS_URL` | yes | BullMQ + rate limiting |
| `JWT_SECRET` | yes | min 32 chars |
| `JWT_ACCESS_TTL` | no | default `15m` |
| `JWT_REFRESH_TTL_DAYS` | no | default 30 |
| `PAYSTACK_SECRET_KEY` | yes | `sk_test_...` / `sk_live_...` |
| `TERMII_API_KEY`, `TERMII_SENDER_ID` | no | required only if sending SMS |
| `RESEND_API_KEY`, `EMAIL_FROM` | no | required only if sending email |

## API

| Method | Route | Auth | Notes |
|---|---|---|---|
| POST | `/api/v1/auth/register` | none | Creates user + tenant, returns tokens |
| POST | `/api/v1/auth/login` | none | `tenantSlug` optional if single membership |
| POST | `/api/v1/auth/refresh` | none | Rotates refresh token |
| POST | `/api/v1/auth/logout` | none | Revokes refresh token |
| GET | `/api/v1/tenants/me` | JWT | Current tenant |
| PATCH | `/api/v1/tenants/me` | admin+ | Update tenant |
| POST | `/api/v1/payments/initialize` | JWT | Starts a Paystack transaction |
| POST | `/api/v1/payments/webhook/paystack` | signature | Idempotent webhook sink |

```bash
# Register
curl -X POST localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"a-strong-password","fullName":"You","tenantName":"Acme","tenantSlug":"acme"}'

# Authenticated call
curl localhost:3000/api/v1/tenants/me -H "Authorization: Bearer <accessToken>"
```

## Adding a feature module

Copy `src/modules/tenants` as the shape: `*.schemas.ts` (Zod), `*.service.ts` (logic + DB), `*.routes.ts` (HTTP). Register it in `src/app.ts`. Add tables to `src/db/schema.ts`, then `npm run db:generate`.

Every tenant-scoped query must filter by `request.tenantId` (from the JWT). Never accept a tenant id from the request body.

## Testing

Integration-first. `npm test` spins a real Postgres via Testcontainers (Docker required) and runs migrations against it. No mocked repositories, because the bugs that matter in multi-tenant systems are query-scoping bugs that mocks hide.

## Deploy

Builds to plain JS: `node dist/server.js`. The `Dockerfile` is multi-stage. Run migrations as a separate step before rolling out new app containers (`npx drizzle-kit migrate`), not inside the app process.

## Notes on structure

Schema lives in a single `src/db/schema.ts` rather than per-file. This is intentional: drizzle-kit's bundler does not resolve NodeNext `.js` import specifiers across schema files, and one file removes that failure mode entirely. Split it only if it becomes genuinely unwieldy, and drive drizzle-kit with a `tsx` loader if you do.
