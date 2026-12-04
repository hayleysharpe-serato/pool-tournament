// Player sign-in: name + 6-digit PIN, signed HTTP-only cookie. Server-only.
import 'server-only';
import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { isAdmin } from '@/lib/auth';
import { getPlayerById } from '@/lib/data';

const COOKIE_NAME = 'pool_player';
/** 60 days: longer than the tournament. */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 60;
export const PIN_LENGTH = 6;
/** Wrong PINs in a row before a lock. */
export const MAX_PIN_FAILURES = 5;
export const LOCK_MINUTES = 10;

export interface SignedInPlayer {
  id: string;
  name: string;
}

/** Who is looking at the site. null: nobody signed in. */
export interface Viewer {
  player: SignedInPlayer | null;
  isAdmin: boolean;
}

/** SESSION_SECRET, or a key derived from ADMIN_PASSWORD when it is not set. null: no sessions possible. */
function sessionKey(): Buffer | null {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!secret) return null;
  return createHash('sha256').update(`pool-tournament-player-cookie:${secret}`).digest();
}

function sign(key: Buffer, payload: string): string {
  return createHmac('sha256', key).update(payload).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function generatePin(): string {
  return String(randomInt(0, 10 ** PIN_LENGTH)).padStart(PIN_LENGTH, '0');
}

/** "salt:hash" in hex, scrypt. */
export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(pin, salt, 32);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(pin, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

/** Sets the sign-in cookie. sessionVersion must match the player's current value. */
export async function startPlayerSession(playerId: string, sessionVersion: number): Promise<void> {
  const key = sessionKey();
  if (!key) throw new Error('No SESSION_SECRET or ADMIN_PASSWORD is set.');
  const expires = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const payload = `${playerId}.${sessionVersion}.${expires}`;
  (await cookies()).set(COOKIE_NAME, `${payload}.${sign(key, payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function endPlayerSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

/** The player in a valid sign-in cookie, or null. A new PIN or a removed player makes old cookies invalid. */
export async function getSignedInPlayer(): Promise<SignedInPlayer | null> {
  const key = sessionKey();
  if (!key) return null;
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [playerId, versionText, expiresText, signature] = parts;
  if (!safeEqual(signature, sign(key, `${playerId}.${versionText}.${expiresText}`))) return null;
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < Date.now()) return null;
  if (!/^[0-9a-f-]{36}$/i.test(playerId)) return null;
  const player = await getPlayerById(playerId);
  if (!player || player.sessionVersion !== Number(versionText)) return null;
  return { id: player.id, name: player.name };
}

/** Admin or signed-in player. null when neither. */
export async function getViewer(): Promise<Viewer | null> {
  const [player, admin] = await Promise.all([getSignedInPlayer(), isAdmin()]);
  if (!player && !admin) return null;
  return { player, isAdmin: admin };
}
