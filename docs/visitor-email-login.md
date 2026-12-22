# Verified visitor email/password authentication

This replaces the previously proposed, unpublished email-shaped alias mode.
New visitors register with their actual email and password through Supabase
Auth's signup endpoint. Do not disable email confirmations. The provider must
send OTP codes ({{ .Token }}, six to ten digits supported; the current
provider setting is eight digits) in both Confirm signup and Reset
password templates. The app verifies the OTP through the provider, re-fetches
the authenticated user, verifies exact email, role and confirmed timestamp,
then records the visitor enrollment marker in auth app metadata. A signup that
returns an immediate session is rejected. The app does not open a visitor
session at registration or verification: password login is required.

Old username accounts keep their original synthetic email HMAC mapping,
verified UUID, password and encrypted local vault. The old-account sign-in
link is compatibility only; no new username registration. New email accounts
have separate immutable UUIDs. Password recovery requires provider-confirmed
OTP before updating a password; old legacy synthetic accounts are not accepted
for email recovery. A rejected password update consumes its OTP: request a
fresh recovery code and choose a different, strong password. A verified recovery can finish enrollment if the initial
marker update failed. No unverified email is treated as verified.

Production gates (in order):
1. Confirm the existing sending domain in the mail dashboard. Use a verified,
   separate sending subdomain and a sending-only credential. Do not change
   root nameservers, website DNS, or existing inbox MX records.
2. Configure Supabase custom SMTP, turn on email confirmation, and use OTP
   templates for signup and recovery; set a conservative rate limit.
3. Verify real delivery and code handling with an explicitly authorized test
   recipient/account. Do not expose provider tokens, OTPs or passwords.
4. Only after these checks, set Vercel Production
   VISITOR_VERIFIED_EMAIL_ENABLED=1 and deploy the approved release. By default
   register/resend/recover/confirm/reset fail closed (no outbound mail).
   Existing verified/legacy password sign-in remains available. Scope rate
   limiting per IP and keyed email bucket; never log raw emails or codes.
5. Confirm public and authenticated paths and verify existing content is intact.

No production records or Supabase database schema changes are performed by
the automated fixtures. This feature is not a cloud-data synchronization
service; the existing per-account encrypted browser storage remains intact.
