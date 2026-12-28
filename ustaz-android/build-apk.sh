#!/usr/bin/env bash
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
assets="$here/../public/assets/ustaz"
: "${ANDROID_JAR:?Path to the Android 35 android.jar}"
: "${BUILD_TOOLS:?Android SDK Build Tools 35 directory}"
: "${ECJ_JAR:?Path to the Eclipse Java compiler JAR}"
: "${USTAZ_TEST_KEYSTORE:?Path to an Android test signing keystore}"
: "${USTAZ_TEST_KEY_PASSWORD:?Password for that test key}"
export USTAZ_TEST_KEY_PASSWORD
out=${1:?Specify an APK output path}
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp"/{res/drawable,assets,flat,classes,dex}
cp "$assets"/{index.html,progress-transfer.js,manifest.webmanifest,icon-192.png,icon-512.png} "$tmp/assets/"
cp "$assets/../appearance-v1.css" "$assets/../appearance-v1.js" "$tmp/assets/"
cp "$assets/icon-192.png" "$tmp/res/drawable/ustaz_icon.png"
"$BUILD_TOOLS/aapt2" compile --dir "$tmp/res" -o "$tmp/flat"
"$BUILD_TOOLS/aapt2" link --manifest "$here/AndroidManifest.xml" -I "$ANDROID_JAR" -A "$tmp/assets" -o "$tmp/unsigned.apk" "$tmp"/flat/*.flat
java -jar "$ECJ_JAR" -source 1.8 -target 1.8 -proc:none -classpath "$ANDROID_JAR" -d "$tmp/classes" "$here/MainActivity.java"
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 23 --output "$tmp/dex" $(find "$tmp/classes" -name '*.class')
(cd "$tmp/dex"; zip -q -j -0 "$tmp/unsigned.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -p -f 4 "$tmp/unsigned.apk" "$tmp/aligned.apk"
"$BUILD_TOOLS/apksigner" sign --v4-signing-enabled false --ks "$USTAZ_TEST_KEYSTORE" --ks-key-alias ustaz-test --ks-pass env:USTAZ_TEST_KEY_PASSWORD --out "$out" "$tmp/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose "$out"
