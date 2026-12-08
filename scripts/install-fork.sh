#!/bin/bash
# Install the fork build from dist/ over /Applications/OpenBot.app.
# Waits until OpenBot quits, keeps the previous app as a backup, then reopens OpenBot.
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
target="/Applications/OpenBot.app"
backup_dir="$HOME/.openbot-fork"
build="$(find "$repo/dist" -maxdepth 2 -name OpenBot.app -type d | head -n 1)"

if [[ -z "$build" ]]; then
  echo "No OpenBot.app in $repo/dist. Run: bun run package" >&2
  exit 1
fi

# Without app-update.yml the app does not check the official update feed.
rm -f "$build/Contents/Resources/app-update.yml"
codesign --force --deep --sign - "$build" >/dev/null 2>&1

# grep -q closes the pipe early, and pipefail then reports a failure, so count the matches instead.
running() { [[ "$(ps -axo comm= | grep -cx "$target/Contents/MacOS/OpenBot")" -gt 0 ]]; }

if running; then
  echo "Waiting for OpenBot to quit (press Cmd+Q in OpenBot)..."
  while running; do sleep 2; done
  sleep 2
fi

mkdir -p "$backup_dir"
rm -rf "$backup_dir/OpenBot-previous.app"
if [[ -d "$target" ]]; then mv "$target" "$backup_dir/OpenBot-previous.app"; fi
ditto "$build" "$target"
echo "Installed $(defaults read "$target/Contents/Info.plist" CFBundleShortVersionString) from $(git -C "$repo" rev-parse --short HEAD). Previous app: $backup_dir/OpenBot-previous.app"
open "$target"
