#!/usr/bin/env bash
# Build an installable .ipa for your own iPad/iPhone.
#
# The app is a native SwiftUI + WKWebView shell; the web UI is bundled inside it, so it
# runs offline with no browser bars. iOS only installs apps signed with YOUR Apple
# certificate, so this script takes your team ID and signing identity.
#
# Usage:
#   TEAM_ID=ABCDE12345 APPLE_ID=you@example.com ./build.sh
#   TEAM_ID=ABCDE12345 SIGN_IDENTITY="Apple Development: You (XXXX)" ./build.sh
#
# Requires: macOS with Xcode 15+ command line tools (xcodebuild), and the web build:
#   (cd ../.. && bun install && bun run build)
set -euo pipefail

cd "$(dirname "$0")"

TEAM_ID="${TEAM_ID:-}"
METHOD="${METHOD:-development}"
OUT="${OUT:-build/ipa}"
WEB_DIST="../../dist"

if [ -z "$TEAM_ID" ]; then
  echo "error: set TEAM_ID (10 characters, from developer.apple.com > Membership)" >&2
  exit 1
fi
if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "error: xcodebuild not found. This must run on macOS with Xcode installed." >&2
  echo "       On Linux/Windows use the GitHub Actions workflow instead." >&2
  exit 1
fi
if [ ! -f "$WEB_DIST/index.html" ]; then
  echo "error: $WEB_DIST/index.html missing. Run: (cd ../.. && bun install && bun run build)" >&2
  exit 1
fi

BUNDLE_ID="${BUNDLE_ID:-com.tidy.app}"
if [ -n "${BUNDLE_ID:-}" ]; then
  echo "==> bundle identifier: $BUNDLE_ID (must be unique to you)"
fi

ARCHIVE="build/Tidy.xcarchive"
rm -rf "$ARCHIVE" "$OUT"
mkdir -p build

echo "==> archive"
xcodebuild \
  -project Tidy.xcodeproj \
  -scheme Tidy \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE" \
  -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$TEAM_ID" \
  PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID" \
  CODE_SIGN_STYLE=Automatic \
  archive

cat > build/ExportOptions.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>${METHOD}</string>
  <key>teamID</key><string>${TEAM_ID}</string>
  <key>signingStyle</key><string>automatic</string>
  <key>stripSwiftSymbols</key><true/>
</dict>
</plist>
PLIST

echo "==> export .ipa"
xcodebuild -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportPath "$OUT" \
  -exportOptionsPlist build/ExportOptions.plist \
  -allowProvisioningUpdates

IPA="$(find "$OUT" -name '*.ipa' | head -1)"
if [ -z "$IPA" ]; then
  echo "error: no .ipa produced. Check the signing errors above." >&2
  exit 1
fi

echo "OK: $IPA"
echo
echo "Install it: connect the iPad/iPhone, open Finder, drag the .ipa onto the device."
echo "With a free Apple ID the app stops opening after 7 days; re-run this script to renew."
