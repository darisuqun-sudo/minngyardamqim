const visitorUsernamePattern = /^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd}._-]{2,29}$/u;
export const visitorPasswordMin = 8;
// Supabase hashes passwords with bcrypt, which takes at most 72 bytes.
export const visitorPasswordMaxBytes = 72;

export function normalizeVisitorUsername(value: string) {
  const username = value.trim().toLowerCase().normalize('NFC');
  return visitorUsernamePattern.test(username) ? username : null;
}

export function validateVisitorCredentials(rawUsername: unknown, rawPassword: unknown, registering: boolean) {
  const username = typeof rawUsername === 'string' ? normalizeVisitorUsername(rawUsername) : null;
  if (!username) return { code: 'invalid_username' } as const;
  if (typeof rawPassword !== 'string' || !rawPassword) return { code: 'missing_password' } as const;
  if (registering && Array.from(rawPassword).length < visitorPasswordMin) return { code: 'password_too_short' } as const;
  if (new TextEncoder().encode(rawPassword).length > visitorPasswordMaxBytes) return { code: 'password_too_long' } as const;
  return { username, password: rawPassword };
}

export interface VisitorAccount {
  username: string;
}

export interface VisitorSession {
  configured: boolean;
  account: VisitorAccount | null;
}
