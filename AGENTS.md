# Tidy

A phone-cleanup companion web app: a storage/cleanup planner, a real local file scanner
(duplicates + heavy files), a zero-knowledge encrypted vault, and a sync/backup checkup.

## Decisions worth remembering
- Vite+ (vp) with Bun. Scripts: `vp run build`, `vp dev`.
- No backend. Files are analysed in the browser with File/DataTransfer APIs; nothing uploads.
- Vault crypto is PBKDF2-SHA256 (310k) + AES-256-GCM in `src/lib/crypto.ts`. Password never stored.
- Files are re-encrypted into `StorageKeys.files`/item ciphertext, so browser quota (~5 MB) limits attachment size.
- "Automatic sync" is honestly implemented as: export an encrypted `tidy-vault.json` into a cloud
  folder the user already owns (File System Access API where available, download otherwise).
- Stated in-app limits: browsers cannot delete phone files or read system passkeys. The Guide has
  the real iOS/Android steps.
- Fonts: Bricolage Grotesque (display) + Instrument Sans (body). Palette: petrol ink on cool paper,
  coral for reclaimed space.

## Installable app (added)
- PWA: `public/manifest.webmanifest` + `public/sw.js` (versioned cache `tidy-v3-*`).
  The worker precaches `/assets/*` hashes parsed from the built index.html, so offline works
  on the first visit after install.
- `src/lib/pwa.ts` handles platform detection, `beforeinstallprompt`, and offline state.
- `src/views/AppsView.tsx` = per-device install steps (iOS/Android/macOS/Windows) plus an
  honest capability table. iOS installs from Safari only; Windows needs Edge/Chrome.
- Service worker intentionally skips `/src/`, `/@vite`, HMR URLs so `vp dev` stays clean.
- Icons in `public/icons/` were rendered from SVG with headless Chromium.

## Native Android build (added)
- Button "Analizza questo dispositivo" (nav: Analisi) in `src/views/CheckupView.tsx`,
  engine in `src/lib/diagnostics.ts`. Marks every value `measured` vs estimated.
- Native APK: WebView shell in `android/` build (source kept at `android/src/...`),
  bundle -> `assets/web`. Bridge: `window.TidyNative.readDevice()` in `src/lib/native.ts`
  (storage, RAM, battery, thermals, network, installed apps) + open system settings screens.
  Signature: self-signed; not Play-Store publishable.
- `vite.config.ts` uses `base: "./"` so one build runs from web, folder, and file:// in the APK.
- APK shipped at `public/downloads/tidy-android.apk` (SHA-256 in the same folder).
- iOS/iPad/Mac/Windows native installers need paid Apple/Microsoft certificates; those platforms
  use the installable PWA instead. Never ship an unsigned file and call it installable.

## Measured storage (final)
- `CheckupView` saves the report to `localStorage["tidy.report.v1"]`.
- `detectedStorage()` in `src/lib/diagnostics.ts` derives capacity/used from the native
  bridge (Android) or the real byte quota (web). Sweep seeds its band from it.
- `StorageBand` has a `measured` prop: when present it shows a "rilevato" readout with a
  "Modifica" escape hatch instead of sliders. Never fabricate device GB on iOS/iPad.
- APK must be repacked after every web build; keep `public/downloads/*.sha256` and the
  checksum printed in AppsView in sync.

## Repository / packaging decisions
- Signing keystore lives at `apps/android/keystore/tidy.jks`, **outside** `build/`, because
  `build.sh` does `rm -rf build`. A rotating key means Android refuses updates. Gitignored;
  CI restores it from `ANDROID_KEYSTORE_BASE64`.
- `public/downloads/tidy-android.apk.sha256` is the single source of truth for the checksum.
  `AppsView` fetches it at runtime. Never hardcode the hash in JSX: editing the string
  changes the bundle, which changes the APK, which invalidates the hash (infinite loop).
- `bun run build` runs `scripts/check-apk.mjs`, which fails on apk/sha256 mismatch.
- Web build uses `base: "./"` so one `dist/` serves web, APK file://, Electron and iOS.
- Electron resolves the web root via `process.resourcesPath` packaged, `../../dist` in dev.

## Publishing
- `scripts/push-github.sh <url>` is the only publish path: it refuses a dirty tree, refuses a
  branch other than `main`, runs the build, then pushes `main` + tags. Verified against a bare
  local remote (push + idempotent re-run).
- Never store a GitHub token in the project. Authentication comes from the user's SSH key,
  `gh auth login`, or a credential helper.

## file:// bundle (must keep working)
- `scripts/classic-bundle.mjs` (`classicScriptForFileProtocol()` in `vite.config.ts`) inlines the
  CSS and fonts and emits **one classic script at the end of `<body>`**. Chromium refuses ES
  modules, external CSS and external fonts on `file://`. A classic script in `<head>` runs before
  `#root` exists (React error #299), so it must stay before `</body>`.
- The app build also sets `assetsInlineLimit: () => true`, so `dist/` is just `index.html` plus
  `public/`. `TIDY_TARGET=web` skips all of this for the site, which is served over https.
- `node scripts/verify-file-protocol.mjs [dir]` is the real check: it opens the build from
  `file://` in Edge/Chrome, asserts the gate is the only clickable thing, clicks it, waits for the
  report and fails on any console error. Run it after every change to the build.

## Marketing site (`site/`)
- The site is a separate Vite+ app in `site/`, built from `Room` and deployed to
  `julienvinciguerra-wq/Site-tidy` GitHub Pages. It is the product's surface, not a
  separate template: same tokens and fonts as the app.
- Download buttons must only use `/releases/latest/download/<stable-name>`. The stable
  names (`tidy-android.apk`, `tidy-windows.exe`, `tidy-macos-arm64.dmg`,
  `tidy-macos-x64.dmg`) are produced by the Release workflow in `.github/workflows/release.yml`.
  `site/scripts/check-links.mjs` compares both sides and fails on a rename.
- The GitHub API is used only to display version and file size. Never let a failed
  fetch block a download link.
- Publish with `./scripts/push-site.sh git@github.com:julienvinciguerra-wq/Site-tidy.git`.
