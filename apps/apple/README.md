# Tidy for iPhone, iPad and Mac — Xcode project

A real native app shell (SwiftUI + WKWebView) that bundles the web UI **inside the app
bundle**, so it runs offline with no browser bar and no address bar. This is what you
install as an `.ipa` on an iPad or iPhone, or as a `.app` on a Mac.

## Why you need Apple to sign it

iOS, iPadOS and macOS only run apps signed with a certificate Apple issues to *your*
account. There is no way for a third party (me) to produce a file that your iPad will
install: the device checks the signature against your Apple ID/team. Two legitimate
options:

| Route | Cost | Result |
| --- | --- | --- |
| Xcode with a free Apple ID | €0 | Install on **your own** device from Xcode, valid 7 days, re-install to renew |
| Apple Developer Program | 99 $/year | `.ipa` installable on your devices, TestFlight, 1-year signing |

Both are done with this project as-is; nothing else to write.

## Build the `.ipa` yourself (fastest, free)

1. On a Mac, install Xcode 15+.
2. Install dependencies and build the web UI once:
   ```sh
   bun install && bun run build
   ```
3. Open `apps/apple/Tidy.xcodeproj`.
4. Select the **Tidy** target → *Signing & Capabilities* → set **Team** to your Apple ID.
   Change the bundle identifier if Xcode asks (`com.tidy.app` is usually taken).
5. Connect the iPad/iPhone by cable, pick it as the run destination, press **Run**.
   The app installs and stays on the device (free accounts must re-run weekly).

To produce a shareable `.ipa` instead:

```sh
xcodebuild -project apps/apple/Tidy.xcodeproj \
  -scheme Tidy -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath build/Tidy.xcarchive archive

xcodebuild -exportArchive \
  -archivePath build/Tidy.xcarchive \
  -exportPath build/ipa \
  -exportOptionsPlist ExportOptions.plist
```

`ExportOptions.plist` needs your team ID and method (`development` or `ad-hoc`).

## Build from GitHub Actions (no Mac at home)

`.github/workflows/apple.yml` runs exactly the commands above on a macOS runner. Add your
signing certificate and provisioning profile as repository secrets, push a tag, and the
workflow uploads `Tidy.ipa` as a build artifact you can download and install.

Required secrets:

| Secret | What it is |
| --- | --- |
| `APPLE_TEAM_ID` | 10-character Team ID from developer.apple.com |
| `BUILD_CERTIFICATE_BASE64` | Your `.p12` distribution certificate, base64-encoded |
| `P12_PASSWORD` | Password of that `.p12` |
| `PROVISIONING_PROFILE_BASE64` | Your `.mobileprovision`, base64-encoded |
| `KEYCHAIN_PASSWORD` | Any random string for the temporary keychain |

## What the app does natively

`TidyNative.readDevice()` returns the platform, model, OS version, screen size, physical
memory and **real free disk space** from `volumeAvailableCapacityForImportantUsage`.
Everything else runs in the bundled web UI. iOS exposes no API to read another app's
storage or the keychain, so the app never claims to; the cleaning steps tell you the exact
taps instead.

## Mac

The same target runs on Apple silicon Macs ("Designed for iPad"). For a proper Mac app,
add a macOS destination to the target in Xcode; the same `TidyApp.swift` compiles.
