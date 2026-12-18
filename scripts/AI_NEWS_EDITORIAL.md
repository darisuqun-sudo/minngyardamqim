# AI news approval and publishing

The public homepage reads **only** `public/assets/ai-news/published.json`. Never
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
