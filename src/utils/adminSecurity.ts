// Cryptographic owner lock & PIN/password hashing utilities (zero plaintext storage)
export const FOUNDER_ADMIN_EMAIL = 'calebanjolaoluwa257@gmail.com';
export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 2 * 60 * 1000; // 2-minute cooldown after 5 failed tries

export type AdminLockMethod = 'pin' | 'password';

export function isVerifiedFounderEmail(email?: string | null, emailVerified?: boolean | null): boolean {
  return Boolean(
    email &&
    emailVerified === true &&
    email.trim().toLowerCase() === FOUNDER_ADMIN_EMAIL.toLowerCase()
  );
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashAdminSecret(secret: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  // Stretch with multiple salted SHA-256 rounds for strong client-side verification
  let data = enc.encode(`${saltHex}::nylora-founder-lock::${secret}`);
  let digest = await crypto.subtle.digest('SHA-256', data);
  for (let i = 0; i < 600; i++) {
    const prev = new Uint8Array(digest);
    const saltBytes = enc.encode(saltHex);
    const combined = new Uint8Array(prev.length + saltBytes.length);
    combined.set(prev, 0);
    combined.set(saltBytes, prev.length);
    digest = await crypto.subtle.digest('SHA-256', combined);
  }
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyAdminSecret(secret: string, saltHex: string, expectedHash: string): Promise<boolean> {
  const computed = await hashAdminSecret(secret, saltHex);
  if (computed.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export interface LockoutState {
  failedAttempts: number;
  lockedUntilMs: number;
}

const LOCKOUT_KEY = 'nylora_admin_lockout_v1';

export function readLockoutState(): LockoutState {
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return { failedAttempts: 0, lockedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<LockoutState>;
    return {
      failedAttempts: Number(parsed.failedAttempts || 0),
      lockedUntilMs: Number(parsed.lockedUntilMs || 0),
    };
  } catch {
    return { failedAttempts: 0, lockedUntilMs: 0 };
  }
}

export function recordFailedAdminAttempt(): LockoutState {
  const cur = readLockoutState();
  const nextAttempts = cur.failedAttempts + 1;
  const next: LockoutState =
    nextAttempts >= MAX_PIN_ATTEMPTS
      ? { failedAttempts: 0, lockedUntilMs: Date.now() + LOCKOUT_DURATION_MS }
      : { failedAttempts: nextAttempts, lockedUntilMs: 0 };
  try {
    localStorage.setItem(LOCKOUT_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearLockoutState(): void {
  try {
    localStorage.removeItem(LOCKOUT_KEY);
  } catch {}
}

export function validateAdminLockInput(method: AdminLockMethod, value: string): string | null {
  if (method === 'pin') {
    if (!/^\d{6}$/.test(value)) {
      return 'Enter exactly 6 digits for your numeric PIN.';
    }
    if (/^(\d)\1{5}$/.test(value)) {
      return 'Avoid repeating the same digit 6 times.';
    }
    return null;
  }
  if (value.length < 8) {
    return 'Admin password must be at least 8 characters.';
  }
  return null;
}
