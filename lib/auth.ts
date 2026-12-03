// Admin password auth. Server-only. ADMIN_PASSWORD env var; signed HTTP-only cookie.
// CONTRACT: the signatures are fixed. The UI session implements the bodies.
import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'pool_admin';
/** 60 days: longer than the tournament. */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 60;

function adminPassword(): string | null {
  const value = process.env.ADMIN_PASSWORD;
  return value && value.length > 0 ? value : null;
}

/** Signing key derived from the password. A new password makes every old cookie invalid. */
function signingKey(password: string): Buffer {
  return createHash('sha256').update(`pool-tournament-admin-cookie:${password}`).digest();
}

function sign(password: string, expires: number): string {
  return createHmac('sha256', signingKey(password)).update(`admin.${expires}`).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  // Hash first so both buffers have the same length and the compare time does not depend on the input.
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** True when the request carries a valid admin cookie. */
export async function isAdmin(): Promise<boolean> {
  const password = adminPassword();
  if (!password) return false;
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return false;
  const [expiresText, signature] = token.split('.');
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || !signature) return false;
  if (expires * 1000 < Date.now()) return false;
  return safeEqual(signature, sign(password, expires));
}

/** Checks the password (constant-time compare). On success sets the cookie and returns true. */
export async function loginAdmin(password: string): Promise<boolean> {
  const expected = adminPassword();
  if (!expected) return false;
  if (!safeEqual(password, expected)) return false;
  const expires = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  (await cookies()).set(COOKIE_NAME, `${expires}.${sign(expected, expires)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
  return true;
}

export async function logoutAdmin(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
