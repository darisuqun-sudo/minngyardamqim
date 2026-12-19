# AI Ustaz Android pilot

This is an offline Android shell for the same curriculum used by the web version in `public/assets/ustaz`. It has its own app ID and does not replace the existing Minng Yardamqim app. It has no Internet permission or application backend; the app stores progress locally. The 98-point unlock rule and lesson quizzes run offline. Scores, completion and drafts stay on the device; there is no progress sync.

Build the test APK with Android SDK Platform 35, Build Tools 35, Java and the Eclipse Java compiler (ECJ). The build script documents the required environment variables. Generate a separate test-signing keystore with alias `ustaz-test`; keep the keystore and passwords out of the repository. Run `bash ustaz-android/build-apk.sh /absolute/path/AI-Ustaz-Android-test.apk`. The test package is not a Play Store release.

## Verify the exact signed APK offline

Version 0.5.0 bundles all 32 lessons and their local exercises, including the independent engineering and research routes. Live tutoring and web links are not available inside the offline app. A test APK signed with the same certificate as an older pilot can be installed over it without clearing existing progress (the app reads the prior WebView record on upgrade if needed).

On a **disposable** emulator using Android 11 or a newer test image, build the separate smoke-test APK with the same SDK and signing settings:

```sh
bash ustaz-android/test/build-smoke-apk.sh /absolute/path/ustaz-smoke.apk
ANDROID_SERIAL=emulator-5554 USTAZ_DISPOSABLE_EMULATOR=yes \
  bash ustaz-android/test/run-offline-smoke.sh /absolute/path/AI-Ustaz-Android-test.apk /absolute/path/ustaz-smoke.apk
```

The script clears the pilot's data **on that test emulator**, enables airplane mode, launches the signed APK, and exercises the three levels, open lesson navigation, and the document, release-decision and retrieval labs in Android WebView. A second run verifies local progress and a practice draft after a cold process restart. Do not run this script on a learner's phone or an emulator containing progress you need.

### Manual web↔Android progress transfer (0.5.2 candidate)

The file picker is local and requires no broad storage permission. It imports
or exports a user-chosen JSON file; on import the course shows the proposed
additions and does not write until the learner selects **Merge**. A file contains
only qualifying lesson IDs and best quiz scores, never answers, practice notes,
chat, or account details. Existing higher scores are kept; completion must
follow the prerequisite sequence and meet the 98 point threshold. These
offline files are not proof of identity or a credential.

Before enabling automatic synchronization, use a physical Android device to:

1. Install an approved signed build. If updating a previous build, verify that
   the signing key matches the existing APK and do not uninstall just to test.
2. With airplane mode on, open the app, confirm 32 lessons, verify lesson 2
   remains locked after scoring 75 and opens after scoring 100.
3. Use Export to save a local JSON document. Import it into the web course;
   cancel once to confirm there is no change, then confirm the merge.
4. Export from the web and use Android Import to select the document. Verify
   scores move in both directions but private text never moves and a lower
   incoming score does not replace a higher local score.
5. Force stop and reopen the app while still in airplane mode; check course
   unlocks, best scores and local practice notes persisted. Try opening malformed
   or oversized JSON and confirm the course state is not modified.

The sample smoke test can check the bundled bridge plus progress in an Android
emulator. It does not replace the physical-device check or system picker test.
