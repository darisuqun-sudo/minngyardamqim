#!/usr/bin/env bash
# Secret scanner is local/offline after downloading a pinned official binary.
# Never upload reports or print a matched substring or raw scan output.
set -euo pipefail
workspace="$(git rev-parse --show-toplevel)"
cd "$workspace"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
version=8.30.1
sha=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
curl -fsSL --max-time 60 "https://github.com/gitleaks/gitleaks/releases/download/v${version}/gitleaks_${version}_linux_x64.tar.gz" -o "$tmp/gitleaks.tar.gz"
printf '%s  %s\n' "$sha" "$tmp/gitleaks.tar.gz" | sha256sum -c - >/dev/null
tar -xzf "$tmp/gitleaks.tar.gz" -C "$tmp" gitleaks
mkdir "$tmp/tracked"
git archive HEAD | tar -xf - -C "$tmp/tracked"
run_scan() {
  local label="$1"; shift
  if "$tmp/gitleaks" "$@" --redact=100 --no-banner --report-format json --report-path "$tmp/$label.json" >"$tmp/$label.log" 2>&1; then
    echo "PASS secret scan: $label."
  else
    echo "Secret scan blocked ($label). Review a redacted report locally; no credential or raw report will be printed." >&2
    exit 1
  fi
}
run_scan tracked-tree dir "$tmp/tracked"
base="${PR_BASE_SHA:-}"
if [[ -n "$base" ]]; then
  [[ "$base" =~ ^[a-f0-9]{40}$ ]] && git cat-file -e "$base^{commit}"
  run_scan pull-request-history git "$workspace" --log-opts="$base..HEAD"
fi
