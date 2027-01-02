#!/bin/bash
# Builds origin/main and installs it on a paired iPhone, once per new commit.
#
#   App/deploy-phone.sh <device-udid>           build + install if main moved since the last install
#   App/deploy-phone.sh <device-udid> --force   build + install now
#
# Builds in its own detached worktree (~/.t3/deploy/ackshually-phone), never in your checkout, at
# background priority. The phone must be paired, in Developer Mode, unlocked and reachable (cable, or
# Wi-Fi with "Connect via network" in Xcode → Devices). If it isn't, nothing is recorded and the next
# run tries again. Signing and the app token come from the git-ignored App/Config/Secrets.xcconfig
# (symlinked into the worktree). Log: ~/.t3/deploy/ackshually-phone.log.
# Run every few minutes by a launchd agent on the owner's Mac (see docs/app-notes.md, "Straight to a phone").
set -euo pipefail

UDID="${1:?usage: deploy-phone.sh <device-udid> [--force]}"
FORCE="${2:-}"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

REPO="$(cd "$(dirname "$0")/.." && pwd)"
STATE="$HOME/.t3/deploy"
WT="$STATE/ackshually-phone"
DD="$STATE/ackshually-phone-DerivedData"
LAST="$STATE/ackshually-phone.last-sha"
LOCK="$STATE/ackshually-phone.lock"
mkdir -p "$STATE"

log() { echo "$(date '+%F %T') $*"; }
notify() { osascript -e "display notification \"$1\" with title \"ackshually → iPhone\"" >/dev/null 2>&1 || true; }

# One run at a time (a build can outlast the launchd interval).
if ! mkdir "$LOCK" 2>/dev/null; then
  # A lock older than an hour is left over from a crashed run.
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +60 2>/dev/null)" ]; then rm -rf "$LOCK"; mkdir "$LOCK"; else exit 0; fi
fi
trap 'rm -rf "$LOCK"' EXIT

git -C "$REPO" fetch -q origin main
SHA="$(git -C "$REPO" rev-parse origin/main)"
if [ "$SHA" = "$(cat "$LAST" 2>/dev/null || true)" ] && [ "$FORCE" != "--force" ]; then exit 0; fi

STATUS="$(xcrun devicectl list devices 2>/dev/null | grep "$UDID" || true)"
if [ -z "$STATUS" ] || echo "$STATUS" | grep -q "unavailable"; then
  log "main is ${SHA:0:7}; phone not reachable, will retry"
  exit 0
fi

log "building ${SHA:0:7}"
if [ -d "$WT/.git" ] || [ -f "$WT/.git" ]; then
  git -C "$WT" checkout -q --detach "$SHA"
else
  git -C "$REPO" worktree add -q --detach "$WT" "$SHA"
fi
ln -sf "$REPO/App/Config/Secrets.xcconfig" "$WT/App/Config/Secrets.xcconfig"
(cd "$WT/App" && ./bootstrap.sh >/dev/null)

if ! taskpolicy -b xcodebuild build -quiet -project "$WT/App/Ackshually.xcodeproj" -scheme Ackshually \
      -destination "id=$UDID" -derivedDataPath "$DD" \
      -allowProvisioningUpdates -allowProvisioningDeviceRegistration; then
  log "build of ${SHA:0:7} failed"
  notify "Build of ${SHA:0:7} failed (see ~/.t3/deploy/ackshually-phone.log)"
  exit 1
fi

if ! xcrun devicectl device install app --device "$UDID" "$DD/Build/Products/Debug-iphoneos/Ackshually.app" >/dev/null; then
  log "install of ${SHA:0:7} failed (phone locked or out of reach?), will retry"
  exit 0
fi

echo "$SHA" > "$LAST"
SUBJECT="$(git -C "$REPO" log -1 --format=%s "$SHA")"
log "installed ${SHA:0:7}: $SUBJECT"
notify "Installed ${SHA:0:7}: $SUBJECT"
