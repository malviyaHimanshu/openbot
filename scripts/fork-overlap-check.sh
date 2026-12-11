#!/bin/bash
# Check whether official OpenBot (upstream/main and recent releases) now has the features of this fork.
# Prints one line per feature: "official" when upstream has it, "fork only" when not.
set -uo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo"
git fetch -q upstream main --tags || { echo "Could not fetch upstream" >&2; exit 1; }

ref=upstream/main
shortcuts=packages/ui/src/features/settings/keyboard-shortcuts.ts

has() { git grep -qE "$1" "$ref" -- "${@:2}" 2>/dev/null; }

check() {
  local name="$1"
  shift
  if "$@"; then printf "official   %s\n" "$name"; else printf "fork only  %s\n" "$name"; fi
}

check "Cmd+T new thread" has 'newThread: both\("KeyT"' "$shortcuts"
check "Cmd+W close thread" has '"closeThread"' "$shortcuts"
check "Shift+Cmd+T reopen thread" has '"reopenThread"' "$shortcuts"
check "Cmd+1-9 go to thread" has '"goToThread"' "$shortcuts"
check "Ctrl+1-9 go to agent" has '"goToAgent"' "$shortcuts"
check "Cmd+P thread switcher" has '"switchThread"|ThreadSwitcher|[Ss]witch (thread|chat)' "$shortcuts" packages/ui/src src/renderer/src packages/i18n
check "Ctrl+Cmd+S toggle sidebar" has 'toggleSidebar: both\("KeyS"|chord\("KeyS", \{ ctrl: true, meta: true' "$shortcuts"
check "Ctrl+Cmd+I toggle right panel" has '"toggleRightPanel"|KeyI", \{ ctrl: true, meta: true' "$shortcuts"
check "Ctrl+J/K/N/P in popup lists" has '"KeyJ"|key === "j"|ctrlKey.*"j"' packages/ui/src src/renderer/src

echo
echo "upstream version: $(git show "$ref:package.json" | grep -m1 '"version"' | tr -dc '0-9.')"
echo "upstream commits not in fork: $(git rev-list --count HEAD.."$ref")"

if command -v gh >/dev/null; then
  echo
  echo "Release notes that mention these features (last 10 releases):"
  gh release list -R nightly-labs/openbot -L 10 --json tagName -q '.[].tagName' 2>/dev/null | while read -r tag; do
    gh release view "$tag" -R nightly-labs/openbot --json body -q .body 2>/dev/null |
      grep -iE "shortcut|thread switcher|switch (thread|chat)|ctrl\+?[jknp]|control [jknp]|⌘ ?[pt1-9]|cmd\+[pt]|side ?panel|right panel|⌃⌘ ?[si]|ctrl\+cmd\+[si]" |
      sed "s/^/  $tag: /"
  done
fi
