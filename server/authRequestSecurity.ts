import { isIP } from 'node:net';
import type { Request } from 'express';

/** Browser requests that can carry credentials must originate on this exact
 * origin, not just a sibling on the same registrable domain. Native clients
 * without browser fetch-metadata may still authenticate with their own proof. */
export function isAllowedAuthOrigin(req: Request): boolean {
  const site = req.get('sec-fetch-site');
  const origin = req.get('origin');
  return site !== 'cross-site' && site !== 'same-site'
    && (!origin || origin === `${req.protocol}://${req.get('host')}`);
}

/** On direct hosted Vercel, use only its overwritten single client-IP header.
 * Else use Express's direct peer address. Group IPv6 /64 and mapped IPv4;
 * a missing/invalid hosted identity fails closed rather than creating a new bucket. */
export function authClientBucketIdentity(req: Request): string | undefined {
  const hosted = (process.env.VERCEL === '1' || process.env.VERCEL === 'true')
    && (process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview');
  const raw = (hosted ? req.get('x-forwarded-for') : req.ip)?.trim();
  if (!raw || raw.includes('%') || !isIP(raw)) return;
  if (isIP(raw) === 4) return raw;
  const normalized = new URL(`http://[${raw}]/`).hostname.slice(1,-1);
  if (normalized.startsWith('::ffff:')) {
    const parts=normalized.slice(7).split(':').map(x=>parseInt(x,16));
    if(parts.length===2)return `${parts[0]>>8}.${parts[0]&255}.${parts[1]>>8}.${parts[1]&255}`;
  }
  const [head,tail]=normalized.split('::');
  const a=head?head.split(':'):[],b=tail?tail.split(':'):[];
  const expanded=tail===undefined?a:[...a,...Array(8-a.length-b.length).fill('0'),...b];
  return expanded.slice(0,4).map(x=>x.padStart(4,'0')).join(':')+'::/64';
}
