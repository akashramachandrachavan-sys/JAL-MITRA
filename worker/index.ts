import { Hono } from 'hono';
import { ApiError } from './lib/errors';
import { rateLimit } from './lib/rate-limit';
import { adminRoutes } from './routes/admin';
import { publicRoutes } from './routes/public';
import type { AppEnv } from './types';

const app = new Hono<AppEnv>();

function applySecurityHeaders(headers: Headers) {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
}

// Response hardening runs outermost so both normal responses and error responses carry these headers.
app.use('*', async (c, next) => {
  await next();
  applySecurityHeaders(c.res.headers);
});

// Everything the Worker handles lives under /api (see `run_worker_first` in wrangler.jsonc).
const api = new Hono<AppEnv>();

// 1) Baseline abuse limit for every API call.
api.use('*', async (c, next) => {
  await rateLimit(c, c.env.RL_API, 'api');
  await next();
});

// 2) CSRF defence in depth (on top of SameSite=Strict cookies): state-changing requests must
//    come from our own origin. Admin routes additionally refuse requests with no Origin at all.
api.use('*', async (c, next) => {
  const method = c.req.method;
  if (method !== 'GET' && method !== 'HEAD') {
    const self = new URL(c.req.url).origin;
    const origin = c.req.header('Origin');
    const site = c.req.header('Sec-Fetch-Site');
    const sameOrigin = origin ? origin === self : site ? site === 'same-origin' : !c.req.path.startsWith('/api/admin');
    if (!sameOrigin) throw new ApiError(403, 'FORBIDDEN_ORIGIN');
  }
  await next();
});

api.route('/admin', adminRoutes);
api.route('/', publicRoutes);

app.route('/api', api);

app.notFound((c) => {
  const res = c.json({ error: { code: 'NOT_FOUND' } }, 404);
  applySecurityHeaders(res.headers);
  return res;
});

// Never leak stack traces, SQL errors or key names to clients.
app.onError((err, c) => {
  if (err instanceof ApiError) {
    const res = c.json(
      { error: { code: err.code, ...(err.fields ? { fields: err.fields } : {}) } },
      err.status as 400,
    );
    applySecurityHeaders(res.headers);
    return res;
  }
  console.error(
    JSON.stringify({
      message: 'unhandled_error',
      path: new URL(c.req.url).pathname,
      method: c.req.method,
      error: err instanceof Error ? err.message : String(err),
    }),
  );
  const res = c.json({ error: { code: 'INTERNAL' } }, 500);
  applySecurityHeaders(res.headers);
  return res;
});

export default app satisfies ExportedHandler<Env>;
