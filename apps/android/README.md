# Tidy — Android build

This builds the installable APK. The app is a thin native shell around the web UI that
lives in `../../` (the repository root). No Gradle needed: `build.sh` drives
`javac` + `d8` + `aapt2` + `apksigner` from the Android SDK command line tools.

## What the native shell adds

`window.TidyNative` (see `src/lib/native.ts` in the web project) exposes **one** read
call and four system intents:

| Bridge | What it does |
| --- | --- |
| `readDevice()` | Model, OS, screen, internal/SD storage numbers, RAM, battery, thermals, network, installed apps by APK size |
| `openStorageSettings()` | Opens the system storage screen |
| `openAppListSettings()` | Opens the app list |
| `openBatterySettings()` | Opens battery saver settings |
| `openDataUsageSettings()` | Opens data usage |
| `showToast(msg)` | Native toast |

It reads nothing else: no contacts, no photos, no messages, no keychain.

## Prerequisites

- JDK 17
- Android SDK: `platforms/android-34` and `build-tools/34.0.0`
- `ANDROID_HOME` pointing at the SDK

## Build

```sh
./build.sh
```

Output: `build/tidy.apk`, signed with `keystore/tidy.jks` (generated on first run, kept
outside `build/` so rebuilds keep the same signing key).

The script bundles the **already-built** web app from `../../dist`. Run the web build
first:

```sh
cd ../.. && bun install && bun run build
```

## Signing

`keystore/tidy.jks` is created on the first build with a throwaway password
(`tidykeystore`). Keep that file: Android only accepts an update signed with the **same**
key. It is gitignored on purpose — never commit it. For a release you intend to distribute, use your own keystore and keep
it out of version control:

```sh
keytool -genkeypair -keystore release.jks -alias tidy -keyalg RSA -keysize 2048 -validity 10000
```

Then pass `KEYSTORE=... KEYSTORE_PASSWORD=... KEY_ALIAS=...` to `build.sh`.

Because this APK is self-signed and not distributed through Google Play, Android shows
"Install unknown apps" the first time. That is expected, not an error.

## Stable updates in CI

If GitHub Actions builds the APK, the keystore must come from a secret or every run gets a
new key and installed copies refuse the update. Create the secret once:

```sh
base64 -w0 keystore/tidy.jks    # paste into ANDROID_KEYSTORE_BASE64
```

Add `ANDROID_KEYSTORE_PASSWORD` (and optionally `ANDROID_KEY_ALIAS`). The workflow restores
`keystore/tidy.jks` before building.

## The keystore is not in git, on purpose

`keystore/tidy.jks` is gitignored: committing a signing key would let anyone publish an
"update" your phone would trust. The copy used for the shipped APK lives in this workspace
at `apps/android/keystore/tidy.jks` — keep it with your backups.

If you lose it, a fresh build still works (it generates a new key), but Android will refuse
to install it **over** the existing app: you have to uninstall first, which erases the
vault stored in the app. Export the vault from the Sync page before reinstalling.
