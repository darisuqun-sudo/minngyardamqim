#!/usr/bin/env bash
set -euo pipefail
# Use only a disposable Android emulator. Existing learner data is not a test fixture.
: "${ANDROID_SERIAL:?Explicitly select the disposable emulator serial}"
: "${USTAZ_DISPOSABLE_EMULATOR:?Set to yes after confirming this is a disposable emulator}"
test "$USTAZ_DISPOSABLE_EMULATOR" = yes
adb="${USTAZ_ADB:-adb}"
run(){ "$adb" -s "$ANDROID_SERIAL" "$@"; }
apk=${1:?Path to the signed app APK}
smoke=${2:?Path to the test APK signed with the same certificate}
pkg=com.minngyardamqim.ustaz.pilot
runner=$pkg.test/.OfflineSmoke
test "$(run shell getprop ro.kernel.qemu | tr -d '\r')" = 1
test "$(run shell getprop sys.boot_completed | tr -d '\r')" = 1
run shell cmd connectivity airplane-mode enable
run shell svc wifi disable
run shell svc data disable
test "$(run shell settings get global airplane_mode_on | tr -d '\r')" = 1
smoke_result(){
  local result
  result=$(run shell am instrument -w -r "$@")
  printf '%s\n' "$result"
  grep -q 'PASS:' <<<"$result"
  ! grep -q 'FAIL:' <<<"$result"
  grep -q 'INSTRUMENTATION_CODE: -1' <<<"$result"
}
if [[ "${USTAZ_VERIFY_EXISTING:-no}" != yes ]]; then
  run install --no-incremental -r "$apk"
  run install --no-incremental -r "$smoke"
  run shell pm clear "$pkg" | grep -q Success
  run shell input keyevent 82
  run shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$pkg/.MainActivity" | grep 'Status: ok'
  smoke_result "$runner"
fi
run shell am force-stop "$pkg"
smoke_result -e mode verify-restart "$runner"
test "$(run shell settings get global airplane_mode_on | tr -d '\r')" = 1
