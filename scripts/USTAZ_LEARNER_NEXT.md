# Learner release, editorial cutover, and Android gate

## Included in the learner release
- Local browser learning resume, current and next lessons, and review reminders.
- Per-question correction with hints and 32 different transfer cases with examples. Ungraded practice does not unlock lessons; the existing 98-point gate does.
- Practical news-agent notebook, with a simulated approval path and no publication or network processing of notes.
- Related lesson links from the two current news stories, video lessons, book guides and translations. A locked lesson stays locked. Main news and learning-resource manifests are unchanged.

## Editorial next step, not enabled by the learner release
- Both site and worker already read the published-only **/assets/ai-news/published.json**. Keep its URL and schema across any migration; existing approved IDs and timestamps must remain intact.
- First stage a private editorial queue and revision-scoped review. Draft, Approve, Publish, and Withdraw must be distinct: edits invalidate approval, no draft appears in the archive, and duplicate ID or canonical URL is rejected atomically. Never import a previously held draft as approved.
- Test independently against non-production Supabase: session authorization, concurrent edits and duplicate publication, transition replay, public projection, input validation and provider outage handling, and idempotent retry. Preserve the static archive and its scheduled Git publishing workflow until cutover; at cutover migrate both writer and verifier so the site and Telegram never disagree about the archive. Use a timed worker read as the final check. Do not change the current private Telegram schedule or delivery mode as part of the learner release.

## Android and further recommendations
- Do not enable automatic website/Android sync until a real Android device passes first launch, airplane-mode navigation, quiz locking, and progress persistence after force stop plus relaunch. An emulator or mobile-width browser is useful but does not count as a physical device.
- First implement opt-in synchronization for lesson ID, completion, quiz score, and the existing gate sequence only. Exclude practice drafts, notebook notes, chat, credentials, and visited URLs. Add a safe merge (best score, union of legitimately passed lessons, no silent deletion), a preview, and revocable consent before enabling it.
- Recommended next learning feature: a short optional spaced review list based on locally missed concepts, not a new unrelated tool. Keep the same mastery gate.
