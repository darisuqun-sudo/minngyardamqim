# «مىڭ ياردەمچىم» باشقۇرۇش مەركىزى

- «بۈگۈنكى ئىشلار»: ساقلانغان لايىھىلەرنىڭ تەستىق سانى، ئەڭ يېڭى ئېلان ۋە تەكشۈرۈلمىگەن ئىشلار. بۇ بەت تېلېگرام بوتىنى بىۋاسىتە تەكشۈرمەيدۇ.
- «خەۋەر لايىھىسى»: سەككىزگىچە لايىھە. ئەسلى مەنبە بىلەن شەخسىي لايىھىنى يانمۇيان كۆرۈش، لايىھىلەرنى سېلىشتۇرۇش. ساقلاش، تەستىق ۋە تورغا ئېلان ئايرىم. ئۆزگەرتىلگەن نەشر قايتا تەستىقلىنىدۇ.
- «ئېلان تارىخى»: تورغا چىققان ۋە قايتۇرۇۋېلىنغان نۇسخىلار. ئېلاننى قايتۇرۇش ئۈچۈن ئېنىق ماۋزۇنى كۆرۈپ جەزملەش كېرەك. قايتۇرۇلغان نۇسخا ئاممىۋى ئارخىپتىن ئېلىنىدۇ، شەخسىي تارىخ يوقىمايدۇ؛ تېلېگرام ۋە باشقا سۇپىلار ئۆزگەرمەيدۇ.
- «سىن لايىھىسى» ۋە «كىتاب لايىھىسى»: مەنبە، ئۇيغۇرچە چۈشەندۈرۈش، دەرس باغلىنىشى ۋە ئىجازەت خاتىرىسى. بۇ نەشر ئۇلارنى شەخسىي ساقلايدۇ، نەشر قىلمايدۇ.
- «دەرس ۋە مەنبەلەر»: ئۈچ سەۋىيە، 32 ئاممىۋى دەرس ۋە ئايرىم ماۋزۇ/مىسال لايىھىسى. ساقلاش دەرس نەشرىنى ياكى ئۆگەنگۈچى نەتىجىسىنى ئۆزگەرتمەيدۇ.
- «تور بېكەت تەڭشىكى»: باش بەت ئېلانى ۋە تۆت قورال؛ ئاخىرقى 20 ئۆزگىرىش ۋە جەزملەنگەن قايتۇرۇش. پارول، API ئاچقۇچى، ئىشلەتكۈچى خاتىرىسى ۋە شەخسىي خەۋەر لايىھىسى تەڭشەك تارىخىغا كىرمەيدۇ.

## كېيىنكى تەۋسىيەلەر

1. دەرس تەھرىرىنى نەشر قىلىشتىن بۇرۇن تور ۋە Android دا كونا نومۇر/ئىلگىرىلەشنى ساقلاش سىنىقى.
2. سىن ۋە كىتاب نەشرى ئۈچۈن ئىجازەت تەكشۈرۈشى، ئېنىق تەستىق ۋە قايتۇرۇۋېلىش سىنىقى.
3. بوت ھالىتىنى دەلىللەيدىغان ئاخىرقى سىناق ۋاقتى، نەتىجە ۋە گۇۋاھنامە؛ تېلېگرام پارولى ياكى شەخسىي ئۇچۇر يەتكۈزۈلمەيدۇ.

### News reader preview
The private article preview uses the same story renderer as the published news panel and can switch between a narrow phone column and a wider desktop column. It has no publication timestamp and does not post, save, or approve a draft. The sentence comparison shows only additions and removals relative to the last saved draft; separate metadata changes (ID, source, URL and date) remain visible. If no draft has been saved yet, there is no comparison baseline.

Content checklist is read-only and covers saved drafts. Duplicate news URLs/IDs and video IDs, lesson bounds and rights-note presence are local checks; a rights note is never proof of translation rights. The explicit authenticated source-check request only probes narrowly allowed official public paths (YouTube video ID via oEmbed, official news sites and D2L), never follows redirects, returns only status, and does not mark unknown responses as reachable. Other sources require manual review. No automatic publication or draft mutation.

Bot evidence is an explicit admin-only imported snapshot, not a live connection. Only fixed date/time, source type, trigger, outcome and private receipt enums are accepted; legacy SQLite/log evidence always has trigger unknown, even when its timestamp is 08:00. Imported reports are labelled, not independent proof. Latest observation per day retained for up to 31 dates; stale/conflicting imports rejected; no preview writes or public exposure. No message content, job/chat IDs, error strings, tokens, credentials, automatic execution, sending, approval or publication. Production worker requires a separate append-only trigger/completion log and sanitized exporter after the timed test, before real automatic integration.
