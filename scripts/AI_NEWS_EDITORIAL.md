# AI news approval and publishing

The public homepage and the Telegram worker read **only**
`/assets/ai-news/published.json`. In Vercel the exact URL is a non-cached server
projection of the checked-in seed plus approved web-admin articles; the
standalone static build still contains the checked-in archive. Never
put reviewer identities, approval messages, unapproved drafts or credentials
in this repository, preview deploys, or public API calls.

1. Run `python3 scripts/collect-ai-news.py` to list recent article URLs from
   the three feeds. The script does not automatically translate or publish.
2. Select at most one relevant story from the last 48 hours, confirm the
   official source and date, and craft an original Uyghur title, brief factual
   summary and a clearly separate “why it matters”. Keep vendor performance
   statements attributed. Send the exact draft with its unique public ID in
   the owner's private conversation for approval.
3. Publish only after the owner explicitly approves that exact text and the
   website destination. Editing the title, summary, rationale, or source
   requires another approval. Do not infer permission from “finish the site”,
   and do not cross-post. Read the existing production manifest first and
   avoid duplicate ID or URL. Record the lookup and approval privately.
4. Add the approved article to the manifest in a focused pull request, recording
   only the public fields in `src/aiNews.ts`. `sourceDate` is YYYY-MM-DD from
   the official page. `publishedAt` is ISO UTC with seconds (no milliseconds).
   Keep the archive sorted with at most 31 articles. No HTML or tracking query
   strings. Run the release tests or wait for verified preview CI; merge the
   exact checked commit into main and verify the published production JSON.

## Website preview gate for the private Telegram workflow

Telegram's script and video approvals only finish the private review. They do
not approve publication on this website. A held draft must stay out of public
files, including the repository and preview deployments.

Before requesting website approval, save just the proposed public text locally
as JSON (fields: `id`, `title`, `summary`, `why`, `source`, `href`,
`sourceDate`; do not add `publishedAt`). Compare it against the latest main
branch and the official source. Then run:

```sh
npm run --silent news:preview -- /path/to/private-draft.json
```

The command never writes the public archive. It validates the article with the
same rules as the website, rejects a duplicate ID or source URL, and returns a
review digest for that exact text. Record the digest with the approval
privately. Re-run against fresh main before merging and verify the same digest.
If the text changed, if it was held, or if the website was not explicitly
approved, do not publish. Set the actual UTC publication time only in the
approved public manifest update; do not use a preview time as a release time.

The release checks validate both news and learning-resource manifests included
in the built site, even when the change did not directly edit the archive.

## Admin workflow and release operation

1. On the separate administrator sign-in page, save a draft and use the preview to compare the exact text with
   its official source. Saving a change invalidates any prior approval.
2. Approve the exact saved revision. Approval does **not** publish.
3. Select **Publish to website** and confirm that exact title and destination.
   Only the public article fields appear in the manifest. There is no Telegram,
   Facebook, or YouTube delivery from these actions.
4. Verify the canonical manifest URL returns HTTP 200 and the expected article
   exactly once. An unavailable storage response is HTTP 503, not a stale fallback.

No database migration is required. The existing private Supabase settings row
stores the current review and published projections. Its per-row revision makes
settings writes, approvals, and publication mutually consistent. Failed CAS
requests are safe to refresh and retry. The published archive limit remains 31.
Player permissions, the Telegram worker, and existing scheduler timing are
unchanged. Browser preview deployments cannot approve or publish.

Legacy Git releases remain compatible while the existing scheduled editorial
workflow is handed over. Do not approve the same article twice through two
routes. The live projection deduplicates any overlap in Git seed versus hosted
items by article ID or normalized source URL.

## Publication history and withdrawal

The authenticated history shows the original publication time for every active
story, including Git seed entries, and the original time plus withdrawal
time for articles removed through the dashboard. It never returns private
drafts. Because there is a single shared admin role, this history does not
identify a person.

Withdraw only after reviewing the exact current website article and separately
confirming the action. The service compares the submitted version with the
canonical published version and commits changes with the same storage revision
as other editorial operations. Repeating the same withdrawal does not add a
second history entry. Withdrawing hides the item from the website and published
JSON, retaining private history. It does not delete a Git seed, contact a
source, or retract messages from Telegram or other channels. Reintroducing
the same identifier or source URL requires a separate future restore workflow;
the ordinary draft flow cannot publish it again. Do not roll back to an
application version that ignores withdrawal records once a real withdrawal is
recorded.

The admin's private editorial queue holds up to eight drafts, including the
current editor. Parking or switching drafts preserves revision-bound approval;
editing the exact text invalidates it. The dashboard never substitutes the
queue, settings history, or a previously withdrawn item for the public archive.
