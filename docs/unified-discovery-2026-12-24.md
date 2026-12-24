# Unified discovery (Phase 2)

Starting from the published Midnight theme, this candidate extends the existing search entry rather than redesigning the tools again.

- Stable tool ordinals are defined by the canonical 23 routes, not the filtered directory position. Hidden modules are excluded by the existing module configuration.
- Exact numbered queries distinguish tools and lessons: a plain number shows both labeled result types; a typed tool/lesson prefix or suffix narrows the results. Arabic-Indic/Persian digits, NFKC, tatweel and Arabic marks are normalized. Curated English aliases and localized descriptions are available in the tool catalogue and unified search.
- 32 public lesson titles and goals are checked against the canonical course source. A search result opens a non-bookmark-changing preview (`#browse-N`); the existing Continue action and explicit study action remain distinct. The course cache version is incremented for this public HTML change.
- Public news and resources are read from the same validated published manifests used by the archive, with the same built-in resources. An exact resource result opens its archive category and item; no unpublished draft, administrative record, unsolicited video embed, or external search request is introduced.
- Search and private item titles remain client-side. The only discovery network requests are two fixed same-origin public manifests, without credentials. Failed/partial manifest loading is shown explicitly and may be retried.
- Existing locale/theme settings, private local shortcuts, mobile gear search, clear/focus behavior and Ctrl/Cmd+K are retained. The discovery modal is loaded on demand; no new dependency, schema, credentials, or paid service.
- Browser validation uses synthetic private records, public release manifests and mocked API routes. No real provider calls, private live accounts, physical phone tests, or public content changes.
