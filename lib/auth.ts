// Admin password auth. Server-only. ADMIN_PASSWORD env var; signed HTTP-only cookie.
// CONTRACT: the signatures are fixed. The UI session implements the bodies.
import 'server-only';

/** True when the request carries a valid admin cookie. */
export async function isAdmin(): Promise<boolean> {
  throw new Error('not implemented');
}

/** Checks the password (constant-time compare). On success sets the cookie and returns true. */
export async function loginAdmin(password: string): Promise<boolean> {
  throw new Error('not implemented');
}

export async function logoutAdmin(): Promise<void> {
  throw new Error('not implemented');
}
