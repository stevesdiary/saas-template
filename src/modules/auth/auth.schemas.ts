// src/modules/auth/auth.schemas.ts
import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(10).max(128),
  fullName: z.string().min(2).max(160),
  tenantName: z.string().min(2).max(160),
  tenantSlug: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, 'Lowercase letters, numbers, hyphens'),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  tenantSlug: z.string().optional(), // omit if user belongs to exactly one tenant
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export const authTokensResponse = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: z.object({
    id: z.string().uuid(),
    email: z.string().email(),
    fullName: z.string(),
  }),
  tenant: z.object({
    id: z.string().uuid(),
    slug: z.string(),
    role: z.enum(['owner', 'admin', 'staff', 'member']),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
