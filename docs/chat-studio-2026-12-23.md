# Conversation studio refresh — 2026-12-23

Design brief: reduce the three stacked controls and heavy chat bubbles visible in the owner’s screenshot; preserve the INTIL identity, the four locales and existing chat functions. Reference patterns from official product documentation, not copies of their brand:

- [ChatGPT model selection](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt): make selected model visible at the point of composition.
- [Claude's model control](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings) and [new look](https://support.claude.com/en/articles/18694317-get-started-with-the-new-look-in-claude): concise controls, findable new chat and searchable history.
- [Gemini Apps](https://support.google.com/gemini/answer/13275745?co=GENIE.Platform%3DAndroid&hl=en-AU): model selection in the composer and a simple attachment entry point.

Implementation: site-branded assistant mark, unboxed assistant transcript, neutral user bubble, readable Uyghur/Arabic-script and Latin text, low-noise actual-model badges, simple model/attachment/microphone/send composer, visible privacy text outside the input, draft-only starter prompts, compact title+history/new controls and accessible history dismissal. No new provider, model, API, billing, vault storage or public publishing changes. The separate voice mode and code preview remain available. Existing browser/API tests continue to cover media, model selection and consent. The screenshot's separate browser/application overlay is not part of the website and cannot be styled by its CSS.

## Desktop header refinement
The owner's follow-up screenshot highlighted three stacked header rows. At 1100 px and wider on the conversation route, place the existing site navigation/account control between the brand and existing search/language/theme controls, leaving the role/history/new-chat/overflow toolbar as the second row. No duplicate navigation or account button. Below the breakpoint the existing navigation stays unchanged, including the mobile bottom bar. Responsive tests verify non-overlap across four locales, account dialog access, width/height boundaries, and draft retention through desktop-to-phone resizing. Home and tool pages retain their layout.
