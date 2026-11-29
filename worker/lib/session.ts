import { fromBase64Url, hmacSign, hmacVerify, toBase64Url } from './crypto';

// Minimal HS256 JWT used purely as a signed, expiring session cookie value.
// The header is fixed and compared literally, which rules out "alg" confusion attacks.

const HEADER = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));

export const SESSION_TTL_SECONDS = 8 * 60 * 60;

export interface SessionClaims {
  sub: string;
  iat: number;
  exp: number;
}

export async function signSession(secret: string, officerId: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = toBase64Url(JSON.stringify({ sub: officerId, iat: now, exp: now + SESSION_TTL_SECONDS }));
  const signature = toBase64Url(await hmacSign(secret, `${HEADER}.${payload}`));
  return `${HEADER}.${payload}.${signature}`;
}

export async function verifySession(secret: string, token: string): Promise<SessionClaims | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts as [string, string, string];
  if (header !== HEADER) return null;

  try {
    const valid = await hmacVerify(secret, `${header}.${payload}`, fromBase64Url(signature));
    if (!valid) return null;
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as Partial<SessionClaims>;
    const now = Math.floor(Date.now() / 1000);
    if (typeof claims.sub !== 'string' || typeof claims.exp !== 'number' || typeof claims.iat !== 'number') return null;
    if (claims.exp <= now || claims.iat > now + 60) return null;
    return { sub: claims.sub, iat: claims.iat, exp: claims.exp };
  } catch {
    return null;
  }
}
