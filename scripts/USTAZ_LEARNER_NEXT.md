# Learner release, editorial cutover, and Android gate

## Included in the learner release
- Local browser learning resume, current and next lessons, and opt-in practice reminders in the dashboard. A missed quiz starts 1-, 3-, and 7-day local reviews; overdue steps do not collapse into a single day.
- Per-question correction with hints and 32 different transfer cases with examples. All lessons open without a minimum score. Quiz scores and completion are tracked separately.
- Practical news-agent notebook, with a simulated approval path and no publication or network processing of notes.
- Related lesson links from the two current news stories, video lessons, book guides and translations. A locked lesson stays locked. Main news and learning-resource manifests are unchanged.

## Editorial release and rollout checks
- Both site and worker already read the published-only **/assets/ai-news/published.json**. Keep its URL and schema across any migration; existing approved IDs and timestamps must remain intact.
- The admin workflow separates saving, approving an exact revision, and explicitly publishing to the website. Edited content invalidates its approval; private text is excluded from the public projection. There is still one private draft slot. Published content uses the same archive URL as the Telegram read path. The old Git seed remains as historical data, not a second preferred writer.
- Keep approval and production publishing separate. Regular verification reads the canonical archive and must not issue test publications, import held material, or change the Telegram worker schedule.


## Android and further recommendations
- Do not enable automatic website/Android sync until a real Android device passes first launch, airplane-mode navigation, quiz locking, and progress persistence after force stop plus relaunch. An emulator or mobile-width browser is useful but does not count as a physical device.
- Course users can manually export and import just completion and best scores as a local JSON file. The import shows a preview before merging and keeps the higher score and existing completions. Notes, review dates, practice drafts and chats are excluded. Android picker source exists for the next test package; do not represent this as a verified native release or automatic syncing.
- Recommended next: verify a real phone offline, then offer explicitly opt-in, account-scoped synchronization for only completion and scores. On the editorial side add an audit log and a confirmed withdrawal/undo operation before expanding the number of writers.
