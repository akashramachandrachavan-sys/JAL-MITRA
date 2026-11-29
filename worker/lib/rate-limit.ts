import type { Context } from 'hono';
import type { AppEnv } from '../types';
import { ApiError } from './errors';

type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };

/** Per-IP rate limit using a Workers Rate Limiting binding. Throws 429 when exceeded. */
export async function rateLimit(c: Context<AppEnv>, limiter: Limiter, scope: string): Promise<void> {
  const ip = c.req.header('CF-Connecting-IP') ?? 'local';
  const { success } = await limiter.limit({ key: `${scope}:${ip}` });
  if (!success) throw new ApiError(429, 'RATE_LIMITED');
}
