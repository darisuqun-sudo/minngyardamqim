# Private feedback (Stage 3) — deployment gate
This is an additive hosted feature. No purchase, new API key, external AI call, database password reset, destructive migration, or change to existing workspace/news/settings/AI quota data is required.

## Activation sequence
1. Review the tested draft and migration `supabase/migrations/202612270001_private_feedback.sql`. Production storage changes need separate owner authorization; **do not apply it to production just because a preview build succeeds**.
2. Use the existing authorized Supabase project SQL editor (not an unrelated database) to execute the exact transaction once after approval. It creates two isolated tables and one service-role-only routine, enables RLS, revokes client privileges, and grants only required server permissions; it does not access/edit existing rows. PostgREST schema reload is included.
3. In the authorized SQL editor, verify table/RPC existence and RLS/client grants using catalog queries only, e.g.
   ```sql
   select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname in ('minng_feedback','minng_feedback_throttle');
   select r,has_table_privilege(r,'public.minng_feedback','SELECT') as can_read,
     has_function_privilege(r,'public.minng_submit_feedback(text,text,text,text,text)','EXECUTE') as can_submit
   from unnest(array['anon','authenticated','service_role']) as r;
   ```
   Expect both tables with RLS, only service_role true for read/submit. Review CI's isolated SQL privilege tests, including column and actual role tests.
4. Once schema is confirmed and exact PR approved, merge/publish. Preview deployments refuse the feedback status, submission, admin read and review regardless of inherited service credentials; therefore the preview is not a live acceptance test.
5. Production verification should be read-only unless the owner explicitly approves a labeled synthetic report and cleanup plan: check both domains' public page/CSP and unauthenticated POST/inbox denial, no test visitor data inserted. The owner can optionally make one real report through a signed-in browser and review it in /yusuf. Do not claim a real signed-in acceptance occurred without verifying it. If deployment needs application rollback, roll back the app normally; leave the additive private tables intact. Do not drop or delete actual reports without separate authorization.

## Privacy and limits
- Feedback requires the existing visitor session; admin sessions are separate. Auth verifies the user with the existing provider. Feedback is not anonymous authentication. The feedback store does not receive username, email, raw IP, account ID, chat, drafts, scores, screenshots or URL parameters. It receives the selected allowlisted category and page, text entered, random receipt, server timestamp and reviewed status.
- A separately scoped daily keyed hash of account ID is used only for throttling and is not joined to the feedback table; expired counter rows are deleted on the next new submission. Not an anonymization guarantee. Hosting/auth provider logs are outside the feedback store.
- Explicit preview and consent before sending. No automatic retry/offline queue. Failed or uncertain submissions preserve the in-page text; if storage accepted but response was lost, manual retry of the exact preview reuses the nonce and receipt. Reloading or changing the report can lose or change the retry identity. No persistent draft is created by this form.
- Recognizable credential patterns and common email addresses are blocked on client/server; not a comprehensive secret or personal-information detector. Avoid sensitive information entirely.
- Feedback has independent atomic limits: 3 accepted submissions/account/day, 100/site/day UTC, and a maximum of 2,000 stored reports, 1,000 input UTF-16 units each. No automatic report deletion or public publication; reviewed state does not remove a record. At capacity, report submission stops explicitly; owner retention decisions and any actual deletion require separate approval.
- Admin inbox reads 50 rows per page and allows only marking reviewed (no content updates, delete, export, forwarding, publication or data restoral). It is excluded from existing admin backups as a separate private store. A true full DB export is a separate postponed task.
- The course link preselects a lesson without including a draft or score; it does not appear in the packaged Android course. The public website feedback form has Uyghur, English, Turkish, Arabic labels and prefers device light/dark colors.
