import { useEffect, useState } from "react";
import { IconArrow, IconCheck, IconDownload, IconLock, IconPhone, IconWarn } from "../components/icons";
import { detectPlatform, useInstallPrompt, type Platform } from "../lib/pwa";
import { isNativeShell, readNativeDevice, gbLabel } from "../lib/native";

type Device = {
  id: Platform;
  name: string;
  where: string;
  steps: string[];
  note: string;
};

const DEVICES: Device[] = [
  {
    id: "ios",
    name: "iPhone and iPad",
    where: "Safari 16.4 or newer",
    steps: [
      "Open Tidy in Safari — not inside Instagram, Gmail, or another app's browser.",
      "Tap the Share button (the square with an arrow), then scroll and tap Add to Home Screen.",
      "Tap Add. The icon appears next to your apps and opens full screen.",
    ],
    note:
      "iOS installs from Safari only. The installed app keeps working offline and stores the vault in Safari's local storage — so do not clear website data, and export a backup.",
  },
  {
    id: "android",
    name: "Android phone and tablet",
    where: "Chrome, Edge, or Samsung Internet",
    steps: [
      "Open Tidy in Chrome, Edge, or Samsung Internet.",
      "Tap the three-dot menu and choose Install app (Chrome may show a small install banner instead).",
      "Confirm Install. Tidy gets its own icon and opens without the browser bar.",
    ],
    note:
      "Chrome also offers an install button on this page when the phone allows it. Samsung Internet calls it Add page to and then Home screen.",
  },
  {
    id: "macos",
    name: "MacBook",
    where: "Safari 17+, Chrome, or Edge on macOS",
    steps: [
      "Safari: from the File menu, choose Add to Dock. The app then lives in your Dock and Launchpad.",
      "Chrome or Edge: click the install icon in the address bar, or open the three-dot menu and choose Cast, save, and share → Install page as app.",
      "Open it like any other app. The vault stays on this Mac and works offline.",
    ],
    note:
      "On Safari 16 the Add to Dock item is missing. Update macOS, or use Chrome or Edge on the same page.",
  },
  {
    id: "windows",
    name: "Windows PC",
    where: "Chrome or Edge",
    steps: [
      "Open Tidy in Edge or Chrome.",
      "Click the app-install icon in the address bar (a small screen with an arrow), or open the menu and pick Apps → Install this site as an app.",
      "Name it Tidy and click Install. It opens in its own window and appears in the Start menu.",
    ],
    note:
      "Windows installs through Chromium browsers, so Edge and Chrome both work. Firefox on Windows does not install web apps; it can still use the site normally.",
  },
];

const HONESTY: { device: string; can: string; cannot: string }[] = [
  {
    device: "iPhone / iPad",
    can: "Scan a folder you pick, store the encrypted vault, read cleaning steps, work offline.",
    cannot: "Delete Photos library items, read iCloud Keychain passkeys, or clear app caches for you.",
  },
  {
    device: "Android",
    can: "Scan folders and SD-card copies, keep the vault, show live 2FA codes, work offline.",
    cannot: "Clear another app's storage, reach /Android/data leftovers directly, or read Google passkeys.",
  },
  {
    device: "MacBook / Windows",
    can: "Scan whole folders and drives, find duplicate photos, export CSV, keep and restore the vault.",
    cannot: "Empty the iPhone's storage when it is connected by cable, or act on a phone's keychain.",
  },
];

export function AppsView() {
  const [platform, setPlatform] = useState<Platform>(() => detectPlatform());
  const { canPrompt, installed, install } = useInstallPrompt();
  const [result, setResult] = useState("");

  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  // Read the real checksum from the file that is served next to the APK, so the
  // number in the UI can never drift from the binary. Embedding it in the bundle
  // would change the bundle, and therefore the APK, on every edit.
  const [checksum, setChecksum] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("./downloads/tidy-android.apk.sha256")
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error("missing"))))
      .then((t) => {
        const hex = (t.trim().split(/\s+/)[0] || "").toLowerCase();
        if (alive && /^[0-9a-f]{64}$/.test(hex)) setChecksum(hex);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const primary = DEVICES.find((d) => d.id === platform) ?? DEVICES[0];
  const nativeDevice = readNativeDevice();
  const inShell = isNativeShell();

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Installable app</div>
          <h1>One app, four kinds of device.</h1>
          <p className="lede">
            Tidy installs on iPhone, Android, MacBook, and Windows from the same address — no app
            store, no account. Installed, it opens full screen and keeps working without a
            connection, because your vault never needs the network.
          </p>
        </div>
        <div className="btn-row">
          {installed ? (
            <span className="rail-lock">
              <IconCheck style={{ width: 14, height: 14 }} /> Installed on this device
            </span>
          ) : canPrompt ? (
            <button
              className="btn btn-coral"
              onClick={async () => {
                const outcome = await install();
                setResult(
                  outcome === "accepted"
                    ? "Installing — look for the Tidy icon in your apps."
                    : outcome === "dismissed"
                      ? "Install dismissed. You can use the steps below any time."
                      : "Your browser did not offer an install prompt. Follow the steps below.",
                );
              }}
            >
              <IconDownload /> Install Tidy
            </button>
          ) : (
            <span className="small muted">
              Follow the steps for {primary.name} below
            </span>
          )}
        </div>
      </div>

      {inShell && nativeDevice ? (
        <div
          className="panel"
          style={{ padding: "14px 18px", marginBottom: 18, borderColor: "var(--petrol)" }}
        >
          <div className="small" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <span className="tag coral">app Android installata</span>
            <strong>
              {nativeDevice.manufacturer} {nativeDevice.model}
            </strong>
            <span className="muted">
              Android {nativeDevice.androidVersion} · {gbLabel(nativeDevice.internalFreeBytes)} liberi ·{" "}
              {Math.round(nativeDevice.batteryLevel)}% batteria
            </span>
            <button
              className="btn btn-sm"
              style={{ marginLeft: "auto" }}
              onClick={() => (window.location.hash = "checkup")}
            >
              Vedi l'analisi
            </button>
          </div>
        </div>
      ) : null}
      {result ? (
        <div className="callout" style={{ marginBottom: 18 }}>
          {result}
        </div>
      ) : null}

      <div className="section-head">
        <h2>Scarica l'app</h2>
        <p>File veri, dove posso compilarli</p>
      </div>

      <div className="download-grid">
        <div className="download-card ready">
          <div className="download-head">
            <span className="tag coral">pronto</span>
            <h3>Android</h3>
          </div>
          <p className="small muted">
            APK firmato, 270 KB, funziona offline. Include l'analisi nativa del telefono:
            archiviazione interna, RAM, batteria, app più pesanti e pulsanti che aprono le
            Impostazioni giuste.
          </p>
          <div className="btn-row" style={{ marginTop: 10 }}>
            <a className="btn btn-coral btn-sm" href="./downloads/tidy-android.apk" download>
              <IconDownload style={{ width: 14, height: 14 }} /> Scarica APK
            </a>
            <span className="hint">
              Android 8+ ·{" "}
              {checksum ? (
                <code title={checksum}>
                  SHA-256: {checksum.slice(0, 8)}…{checksum.slice(-8)}
                </code>
              ) : (
                <span>verifica il file con il .sha256 accanto all'APK</span>
              )}
            </span>
          </div>
          <p className="hint" style={{ marginTop: 8 }}>
            Installazione: apri il file sul telefono e consenti “Installa app sconosciute” per il
            browser o per Files. Non è sul Play Store, quindi non si aggiorna da sola.
          </p>
        </div>

        <div className="download-card">
          <div className="download-head">
            <span className="tag">da compilare</span>
            <h3>iPhone · iPad · Mac · Windows</h3>
          </div>
          <p className="small muted">
            Qui non c'è un file già pronto, e non per pigrizia: iPhone, iPad e Mac installano
            solo app firmate con un certificato Apple legato al <em>tuo</em> account, e Windows
            mostra un avviso finché il file non è firmato. Un file compilato da me senza quelle
            firme verrebbe rifiutato dal sistema.
          </p>
          <p className="small muted" style={{ marginTop: 8 }}>
            Il progetto completo è nel repository, pronto da compilare con la tua firma:
          </p>
          <div className="table-wrap" style={{ marginTop: 8 }}>
            <table className="mini-table">
              <tbody>
                <tr>
                  <th>iPhone · iPad</th>
                  <td>
                    <code>apps/apple/Tidy.xcodeproj</code> — apri in Xcode, scegli il tuo Team,
                    premi Run. Con un Apple ID gratuito l'app resta 7 giorni, poi si reinstalla.
                  </td>
                </tr>
                <tr>
                  <th>Mac</th>
                  <td>
                    stesso progetto Xcode, oppure <code>apps/desktop</code> per il <code>.dmg</code>
                  </td>
                </tr>
                <tr>
                  <th>Windows</th>
                  <td>
                    <code>apps/desktop</code> → <code>bun run dist:win</code> produce l'installer
                    <code>.exe</code>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            Senza un Mac puoi usare GitHub Actions: i workflow <code>apple.yml</code> e{" "}
            <code>desktop.yml</code> compilano sui server di GitHub e ti lasciano il file da
            scaricare. Per l'<code>.ipa</code> servono le tue credenziali Apple come secret del
            repository (istruzioni in <code>apps/apple/README.md</code>).
          </p>
          <p className="hint" style={{ marginTop: 8 }}>
            Nel frattempo, se vuoi solo provarla, questa pagina si installa come app anche su
            iPhone/iPad/Mac/Windows: è la stessa interfaccia, ma resta dentro il browser del
            sistema. Non è il file nativo.
          </p>
        </div>
      </div>

      <div className="section-head">
        <h2>Your device</h2>
        <p>Detected from this browser</p>
      </div>

      <div className="panel" style={{ padding: "18px 20px" }}>
        <div className="step-main">
          <h3 style={{ fontSize: 19, marginBottom: 4 }}>
            <IconPhone style={{ width: 17, height: 17, verticalAlign: "-2px" }} /> {primary.name}
            <span className="tag" style={{ marginLeft: 8 }}>
              {primary.where}
            </span>
          </h3>
          <ol style={{ margin: "10px 0 0", paddingLeft: 20, display: "grid", gap: 8 }}>
            {primary.steps.map((step) => (
              <li key={step} className="small" style={{ color: "var(--ink-soft)" }}>
                {step}
              </li>
            ))}
          </ol>
          <p className="hint" style={{ marginTop: 12 }}>
            {primary.note}
          </p>
        </div>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Every platform</h2>
          <p>Same address, same vault</p>
        </div>
        <div className="steps">
          {DEVICES.map((device, index) => (
            <article className="step" key={device.id}>
              <div className="step-num">{String(index + 1).padStart(2, "0")}</div>
              <div className="step-main">
                <h3>
                  {device.name}
                  {device.id === platform ? (
                    <span className="tag coral">this device</span>
                  ) : null}
                </h3>
                <div className="step-body">
                  <p className="hint" style={{ marginBottom: 6 }}>
                    {device.where}
                  </p>
                  {device.steps.map((step) => (
                    <p key={step}>{step}</p>
                  ))}
                  <p className="hint" style={{ marginTop: 8 }}>
                    {device.note}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>What the app can honestly do on each one</h2>
          <p>No invented permissions</p>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Device</th>
                <th>Works in the app</th>
                <th>Needs the phone itself</th>
              </tr>
            </thead>
            <tbody>
              {HONESTY.map((row) => (
                <tr key={row.device}>
                  <td style={{ whiteSpace: "nowrap", fontWeight: 500 }}>{row.device}</td>
                  <td style={{ color: "var(--ink-soft)" }}>{row.can}</td>
                  <td style={{ color: "var(--ink-soft)" }}>{row.cannot}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="callout" style={{ marginTop: 16 }}>
          <strong>Why the line is exactly there:</strong> an installed web app still runs in a
          browser sandbox. That sandbox is what keeps your passkeys and photo library safe from any
          website — including this one. Use the{" "}
          <button className="btn-quiet" onClick={() => (window.location.hash = "guide")}>
            cleaning guide
          </button>{" "}
          for the deletions that need the operating system.
        </div>
      </div>

      <div className="section cols">
        <div className="panel" style={{ padding: "16px 18px" }}>
          <h3 style={{ fontSize: 16, marginBottom: 6 }}>
            <IconLock style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> The vault on each
            device
          </h3>
          <p className="small muted" style={{ lineHeight: 1.6 }}>
            The vault is stored per browser. To use it on a second device, export the encrypted
            backup on the first one and restore it on the second. Same password, same entries, and
            the file stays ciphertext in your cloud folder in between.
          </p>
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => (window.location.hash = "sync")}>
              Set up sync <IconArrow style={{ width: 14, height: 14 }} />
            </button>
          </div>
        </div>
        <div className="panel" style={{ padding: "16px 18px" }}>
          <h3 style={{ fontSize: 16, marginBottom: 6 }}>
            <IconWarn style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> Before you clear
            browser data
          </h3>
          <p className="small muted" style={{ lineHeight: 1.6 }}>
            Clearing site data or uninstalling the app can erase the vault from that device. Export a
            backup first, and keep the password in your phone's password manager. There is no reset
            and no recovery email by design.
          </p>
        </div>
      </div>
    </>
  );
}
