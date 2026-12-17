# AI Ustaz Android pilot

This is an offline Android shell for the same curriculum used by the web version in `public/assets/ustaz`. It has its own app ID and does not replace the existing Minng Yardamqim app. It has no Internet permission or application backend; Android WebView stores progress locally. The learner can transfer completion markers manually using the USTAZ1 code. Drafts stay on the device.

Build the test APK with Android SDK Platform 35, Build Tools 35, Java and the Eclipse Java compiler (ECJ). The build script documents the required environment variables. Generate a separate test-signing keystore with alias `ustaz-test`; keep the keystore and passwords out of the repository. Run `bash ustaz-android/build-apk.sh /absolute/path/AI-Ustaz-Android-test.apk`. The test package is not a Play Store release.
