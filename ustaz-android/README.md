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

The script clears the pilot's data **on that test emulator**, enables airplane mode, launches the signed APK, and exercises the three levels, the 98-point gate, and the document, release-decision and retrieval labs in Android WebView. A second run verifies local progress and a practice draft after a cold process restart. Do not run this script on a learner's phone or an emulator containing progress you need.
