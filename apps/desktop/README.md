# Tidy desktop (Windows + macOS)

A real installable desktop app: Electron loads the built web UI from `../../dist` **inside
the app package**, so there is no browser bar, no address bar, and it works offline.

## Run locally

```sh
bun install
bun run build            # builds the web UI into dist/
cd apps/desktop
bun install
bun run start
```

## Build the installer

| Platform | Command | Output |
| --- | --- | --- |
| Windows | `bun run dist:win` | `release/Tidy Setup <version>.exe` (NSIS installer) |
| macOS | `bun run dist:mac` | `release/Tidy-<version>.dmg` |
| Linux | `bun run dist:linux` | `release/Tidy-<version>.AppImage` |

### Windows signing

An unsigned `.exe` still installs, but Windows SmartScreen shows "Windows protected your
PC" until enough people run it. To remove that warning you need an **OV/EV code-signing
certificate** (roughly 200–400 €/year) and these variables set before `bun run dist:win`:

```
CSC_LINK=/path/to/certificate.pfx
CSC_KEY_PASSWORD=your-password
```

That certificate is issued to your company/person, so it cannot be generated here.

### macOS signing

An unsigned `.dmg` opens with a right-click → Open, or `xattr -dr com.apple.quarantine
/Applications/Tidy.app`. Proper distribution needs an Apple Developer account
(`CSC_LINK`, `CSC_KEY_PASSWORD`, plus `notarize: true` in a `build` block).

## GitHub Actions

`.github/workflows/desktop.yml` builds the Windows installer and the macOS `.dmg` on
GitHub's runners and attaches them as artifacts. Push a tag `v*` to get a GitHub Release
with both files attached.
