# Tool 02: Project Templates
The prior supplied full-stack and RAG examples were incomplete stubs (a server with no useful route and an empty query function). They also named unsupported or unconnected models. The replacement includes complete small self-contained teaching examples, explicitly not connected to an AI service:
- Local assistant: a Node.js 24 loopback-only HTTP server, health route, static HTML UI with local word counting, instructions, and error status codes.
- Retrieval starter: deterministic keyword search with Unicode normalization, line references and no fabricated answer if no match. It is not semantic retrieval or a full generative RAG implementation.
- The viewer is read-only, with an exact JSON bundle and individual source-file downloads, clear instructions, localized controls, visible clipboard rejection, and protection against late clipboard completion after switching files/projects.
- Existing customized projects are retained verbatim. Only exact old bundled example objects are upgraded; empty collections stay empty.
- No app executes downloaded code automatically; no credentials, database, paid provider, new dependency or outbound AI call is required.
Tests: actual exported server and retrieval examples via Node.js; browser verifies downloads, word-count UI, clipboard handling, existing project persistence, empty state and mobile/RTL layout. No physical-device test or production personal-account records used.
