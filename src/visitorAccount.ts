// Usernames are freely chosen visible Unicode text. Keep only a generous
// transport bound and reject invisible formatting/control characters. The
// previous trim/lowercase/NFC identity mapping is intentionally unchanged.
const visitorUsernameMaxBytes = 512;
const unsafeUsername = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
const visibleUsername = /[^\p{White_Space}\p{Cf}\p{M}]/u;
// Password-only sign-in: OWASP recommends 15 characters for new credentials.
// Existing accounts keep the legacy login path; no forced password change.
export const visitorPasswordMin = 15;
// Supabase hashes passwords with bcrypt, which takes at most 72 bytes.
export const visitorPasswordMaxBytes = 72;

export function normalizeVisitorUsername(value: string) {
  const username = value.trim().toLowerCase().normalize('NFC');
  return username && !username.includes('@') && !unsafeUsername.test(username) && visibleUsername.test(username) && new TextEncoder().encode(username).length <= visitorUsernameMaxBytes ? username : null;
}

export function validateVisitorCredentials(rawUsername: unknown, rawPassword: unknown, registering: boolean) {
  const username = typeof rawUsername === 'string' ? normalizeVisitorUsername(rawUsername) : null;
  if (!username) return { code: 'invalid_username' } as const;
  if (typeof rawPassword !== 'string' || !rawPassword) return { code: 'missing_password' } as const;
  if (registering && Array.from(rawPassword).length < visitorPasswordMin) return { code: 'password_too_short' } as const;
  if (new TextEncoder().encode(rawPassword).length > visitorPasswordMaxBytes) return { code: 'password_too_long' } as const;
  return { username, password: rawPassword };
}

// Format validation only. The server requires verified ownership from Supabase.
export function normalizeVisitorEmail(value:string){
  const email=value.trim().toLowerCase();
  if(email.length>254||!email)return null;
  const parts=email.split('@');if(parts.length!==2)return null;
  const [local,domain]=parts;
  if(local.length<1||local.length>64||!(/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i).test(local)||local.startsWith('.')||local.endsWith('.')||local.includes('..'))return null;
  const labels=domain.split('.');
  if(labels.length<2||labels.some(label=>!(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i).test(label)))return null;
  return email;
}
export function validateVisitorEmailCredentials(rawEmail:unknown,rawPassword:unknown,registering:boolean){
  const email=typeof rawEmail==='string'?normalizeVisitorEmail(rawEmail):null;
  if(!email)return {code:'invalid_email'} as const;
  if(typeof rawPassword!=='string'||!rawPassword)return {code:'missing_password'} as const;
  if(registering&&Array.from(rawPassword).length<visitorPasswordMin)return {code:'password_too_short'} as const;
  if(new TextEncoder().encode(rawPassword).length>visitorPasswordMaxBytes)return {code:'password_too_long'} as const;
  return {email,password:rawPassword};
}
export interface VisitorAccount {
  // Kept for the account-vault bootstrap and existing clients.
  username: string;
  email?:string;
}

export interface VisitorSession {
  configured: boolean;
  account: VisitorAccount | null;
}
