# Account-local private records (v1)
- Existing visitor authentication is unchanged. The new same-origin, no-store
  GET /api/account/vault authenticates the HttpOnly visitor cookie via Supabase's
  user endpoint. Keys are HMAC-derived from the existing, high-entropy
  VISITOR_IDENTITY_KEY and the verified immutable auth user UUID, with separate
  purpose tags for the opaque storage scope and AES key. Do not rotate this
  identity key without a deliberate migration; it is already needed for login
  identity mapping. Never expose or log key responses.
- Workspace and browser course data use an explicit storage allowlist.
  Signed-in records are AES-256-GCM encrypted individually with random 96-bit
  IVs and account/key-bound associated data; the non-extractable browser
  CryptoKey, plaintext working state and provider response are not persisted.
  Language/theme are device preferences. Guest records remain separate and
  plaintext, with a clear warning. Native Android progress continues using
  its existing offline storage. No Supabase schema or cloud data changes.
- No automatic guest migration: an empty authenticated account can explicitly
  copy only its owner's legacy browser records. Original guest records stay
  intact; third-party credentials/connectors and backup snapshots are excluded.
  Copy/restore validates all ciphertext before writing and rolls back newly inserted entries on a detected write error; the original guest records are never deleted.
  Guest data may contain historical data whose ownership cannot be inferred.
- Account switching flushes outstanding writes before login/logout and reloads
  from the verified scope, with cross-tab notification, stale-write checks and
  periodic verification. Previously saved ciphertext is never silently
  overwritten on authentication/decryption errors or storage quota failure.
- The design is local encryption, not end-to-end encryption or cross-device
  cloud synchronization. A trusted server can derive the storage key, and
  same-origin scripts or a compromised browser can access an active session.
  Signed-in vaults need network authentication to reopen. Browser quota,
  clearing browser data, key rotation, and device loss remain risks: retain
  user-approved private backups. Users can download a portable, encrypted account archive from the visitor account
  dialog and restore it into an empty browser vault after authenticating the
  same account; all entries are authenticated before any write, third-party
  credentials are excluded, and quota failures roll back new inserted records.
  Existing settings exports and course transfer also remain available. Optional
  cloud synchronization requires a separately tested follow-up.
