import { useEffect, useMemo, useState } from "react";
import { Dialog } from "../components/Dialog";
import {
  IconArrow,
  IconCheck,
  IconCloud,
  IconDownload,
  IconLock,
  IconShield,
  IconUpload,
  IconWarn,
} from "../components/icons";
import { formatBytes, stamp } from "../lib/format";
import { readJson, storageKeys, writeJson, notify } from "../lib/storage";
import { isEnvelope } from "../lib/crypto";
import { unlock } from "../lib/vault";
import {
  CLOUD_PROVIDERS,
  buildBackupCheck,
  getSyncSettings,
  makePortableBackup,
  saveSyncSettings,
} from "../lib/sync";
import type { View } from "../App";

type Summary = { count: number; updatedAt: string | null };

function readSummary(): Summary {
  return readJson<Summary>(storageKeys.settings, { count: 0, updatedAt: null });
}

export function SyncView({ go }: { go: (view: View) => void }) {
  const [sync, setSync] = useState(getSyncSettings);
  const [summary, setSummary] = useState<Summary>(readSummary);
  const [provider, setProvider] = useState<string>(() => getSyncSettings().cloudFolder ? guessProvider(getSyncSettings().cloudFolder) : "icloud");
  const [showExport, setShowExport] = useState(false);
  const [showImport, setShowImport] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setSummary(readSummary());
    setSync(getSyncSettings());
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const hasVault = useMemo(() => Boolean(readJson(storageKeys.meta, null)), []);
  const checks = buildBackupCheck({
    hasVault,
    vaultItems: summary.count,
    lastBackup: sync.lastBackup,
    cloudLabel: sync.cloudFolder,
  });
  const selected = CLOUD_PROVIDERS.find((p) => p.id === provider) ?? CLOUD_PROVIDERS[0];

  function chooseFolder(folder: string) {
    setSync(saveSyncSettings({ cloudFolder: folder }));
    setToast(`Backup folder set to ${folder || "none"}`);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Make it survive the worst day.</h1>
          <p className="lede">
            A cleaning app that deletes files is only safe if the things you cannot lose already
            exist somewhere else. Here is a real backup checkup, and an encrypted copy you can put
            in a cloud folder you already pay for.
          </p>
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={() => setShowImport("")}>
            <IconUpload /> Restore a backup
          </button>
          <button className="btn btn-coral" onClick={() => setShowExport(true)}>
            <IconDownload /> Export encrypted backup
          </button>
        </div>
      </div>

      <div className="section-head">
        <h2>Backup checkup</h2>
        <p>
          {checks.filter((c) => c.status === "ok").length} of {checks.length} ready
        </p>
      </div>

      <div className="panel" style={{ padding: "4px 18px" }}>
        {checks.map((check) => (
          <div className="copy-row" key={check.id}>
            <span className={`dot ${check.status}`} aria-hidden="true" />
            <div>
              <div style={{ fontWeight: 500 }}>
                {check.label}
                {check.status === "bad" ? (
                  <span className="tag coral" style={{ marginLeft: 8 }}>
                    needs action
                  </span>
                ) : null}
              </div>
              <div className="small muted" style={{ marginTop: 2 }}>
                {check.detail}
              </div>
            </div>
            <span className="small muted">
              {check.status === "ok" ? <IconCheck style={{ width: 15, height: 15 }} /> : null}
            </span>
          </div>
        ))}
      </div>

      <div className="section sync-grid">
        <div>
          <div className="section-head">
            <h2>Where the copy lives</h2>
            <p>Pick the cloud you already trust</p>
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {CLOUD_PROVIDERS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setProvider(option.id)}
                aria-pressed={provider === option.id}
                style={{
                  textAlign: "left",
                  background: provider === option.id ? "var(--surface)" : "transparent",
                  border: `1px solid ${provider === option.id ? "var(--ink)" : "var(--line)"}`,
                  borderRadius: 8,
                  padding: "12px 14px",
                  display: "grid",
                  gridTemplateColumns: "22px minmax(0,1fr)",
                  gap: 10,
                  alignItems: "start",
                }}
              >
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    border: "1px solid var(--ink-soft)",
                    marginTop: 4,
                    background: provider === option.id ? "var(--petrol)" : "transparent",
                    boxShadow:
                      provider === option.id ? "inset 0 0 0 3px var(--surface)" : "none",
                  }}
                  aria-hidden="true"
                />
                <span>
                  <span style={{ fontWeight: 500 }}>{option.name}</span>
                  <span className="small muted" style={{ display: "block", marginTop: 2 }}>
                    {option.note}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="callout" style={{ marginTop: 14 }}>
            <strong>What “automatic” really means here:</strong> {selected.detail} This website is
            not a background service — it cannot run while your phone is asleep.
          </div>
        </div>

        <div>
          <div className="section-head">
            <h2>Set the destination</h2>
            <p>One folder, one filename</p>
          </div>
          <div className="panel" style={{ padding: "16px 18px" }}>
            <label className="field">
              <span>Folder path or name</span>
              <input
                type="text"
                value={sync.cloudFolder}
                onChange={(event) => chooseFolder(event.target.value)}
                placeholder={selected.save}
              />
            </label>
            <div className="btn-row" style={{ marginBottom: 14 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => chooseFolder(selected.save)}>
                Use “{selected.save}”
              </button>
            </div>
            <div className="small muted" style={{ lineHeight: 1.6 }}>
              The app saves a single file, <code>tidy-vault.json</code>, into this folder. Overwrite
              it each time. Your cloud client does the syncing to your other devices, and it only
              ever sees ciphertext.
            </div>
            <div style={{ borderTop: "1px solid var(--line-soft)", marginTop: 14, paddingTop: 14 }}>
              <div className="small" style={{ display: "grid", gap: 6 }}>
                <span>
                  <strong className="num">{formatBytes(sync.lastBackupSize)}</strong>{" "}
                  <span className="muted">last exported file</span>
                </span>
                <span className="muted">
                  {sync.lastBackup
                    ? `Exported ${new Date(sync.lastBackup).toLocaleString()}`
                    : "Never exported from this browser"}
                </span>
              </div>
              <div className="btn-row" style={{ marginTop: 12 }}>
                <button className="btn" onClick={() => setShowExport(true)}>
                  <IconDownload style={{ width: 15, height: 15 }} /> Export now
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => go("vault")}>
                  Open vault
                </button>
              </div>
            </div>
          </div>

          <div className="panel" style={{ padding: "16px 18px", marginTop: 16 }}>
            <h3 style={{ fontSize: 16, marginBottom: 6 }}>
              <IconShield style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> What is in the
              file
            </h3>
            <p className="small muted" style={{ lineHeight: 1.6 }}>
              Every entry, attachment, and the salt needed to derive your key — all of it encrypted
              with AES-256-GCM. The only readable parts are the format version and the creation
              date. Without your password the file is noise, including to the cloud provider and to
              this app.
            </p>
          </div>
        </div>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Other things to sync</h2>
          <p>Handled by the phone's own tools</p>
        </div>
        <div className="cols">
          <div className="panel" style={{ padding: "16px 18px" }}>
            <h3 style={{ fontSize: 16, marginBottom: 6 }}>
              <IconCloud style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> Photos and files
            </h3>
            <p className="small muted" style={{ lineHeight: 1.6, marginBottom: 12 }}>
              iCloud Photos or Google Photos sync the originals. Keep the phone on
              “Optimize storage”, and full-resolution copies exist off-device before you delete
              anything.
            </p>
            <div className="btn-row">
              <button className="btn btn-ghost btn-sm" onClick={() => go("guide")}>
                Photo backup steps <IconArrow style={{ width: 14, height: 14 }} />
              </button>
            </div>
          </div>
          <div className="panel" style={{ padding: "16px 18px" }}>
            <h3 style={{ fontSize: 16, marginBottom: 6 }}>
              <IconLock style={{ width: 15, height: 15, verticalAlign: "-2px" }} /> Passkeys
            </h3>
            <p className="small muted" style={{ lineHeight: 1.6, marginBottom: 12 }}>
              Turn on iCloud Keychain or Google Password Manager sync. Those systems are the only
              ones that can move passkeys between devices, because the private key never leaves the
              secure enclave. Use the vault for a recovery record.
            </p>
            <div className="btn-row">
              <button className="btn btn-ghost btn-sm" onClick={() => go("vault")}>
                Recovery records <IconArrow style={{ width: 14, height: 14 }} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="warn-strip" style={{ marginTop: 22 }}>
        <IconWarn style={{ width: 14, height: 14, verticalAlign: "-2px" }} /> There is no recovery
        if you forget the vault password. Store it in your phone's password manager now, before you
        put anything important inside.
      </div>

      {showExport ? (
        <ExportDialog
          onClose={() => setShowExport(false)}
          onDone={(size) => {
            const next = saveSyncSettings({
              lastBackup: new Date().toISOString(),
              lastBackupSize: size,
            });
            setSync(next);
            setToast("Encrypted backup written");
          }}
        />
      ) : null}

      {showImport !== null ? (
        <ImportDialog
          initial={showImport}
          onClose={() => setShowImport(null)}
          onDone={() => {
            setSummary(readSummary());
            setHasVaultRefresh();
            setToast("Backup restored — open the vault to unlock it");
          }}
        />
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </>
  );
}

function setHasVaultRefresh() {
  notify("vault");
  notify("sync");
}

function guessProvider(folder: string): string {
  const value = folder.toLowerCase();
  if (value.includes("icloud")) return "icloud";
  if (value.includes("google") || value.includes("drive")) return "gdrive";
  if (value.includes("dropbox")) return "dropbox";
  return "folder";
}

function ExportDialog({ onClose, onDone }: { onClose: () => void; onDone: (size: number) => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function run() {
    setError("");
    setBusy(true);
    try {
      const key = await unlock(password);
      const blob = await makePortableBackup(key);
      const filename = `tidy-vault-${stamp()}.json`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDone(true);
      onDone(blob.size);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Export encrypted backup"
      subtitle="The file stays encrypted with your vault password"
      onClose={onClose}
      footer={
        done ? (
          <button className="btn" onClick={onClose}>
            Done
          </button>
        ) : (
          <>
            <button className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button className="btn" onClick={() => void run()} disabled={!password || busy}>
              {busy ? "Encrypting…" : "Choose where to save"}
            </button>
          </>
        )
      }
    >
      {done ? (
        <div className="callout" style={{ borderColor: "var(--petrol)" }}>
          <strong>Saved.</strong> If a save dialog did not appear, the file is in your Downloads
          folder. Move it into the cloud folder you chose, and it will sync to your other devices.
          Check the checkup above — the export date should now be today.
        </div>
      ) : (
        <>
          <p className="small muted" style={{ marginBottom: 14 }}>
            Confirm your password to decrypt the vault into an export envelope. The file is written
            with the same AES-256-GCM key, so it is safe to store anywhere.
          </p>
          <label className="field">
            <span>Vault password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Enter" && password) void run();
              }}
            />
          </label>
          {error ? (
            <div className="warn-strip" role="alert">
              {error}
            </div>
          ) : null}
        </>
      )}
    </Dialog>
  );
}

function ImportDialog({
  initial,
  onClose,
  onDone,
}: {
  initial: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [error, setError] = useState(initial);
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File) {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        app?: string;
        meta?: unknown;
        items?: unknown;
      };
      if (parsed.app !== "tidy" || !parsed.meta || !parsed.items) {
        throw new Error("That is not a Tidy backup file.");
      }
      if (!isEnvelope(parsed.items)) throw new Error("The backup's entries are not encrypted.");
      if (!isEnvelope((parsed.meta as { check?: unknown }).check)) {
        throw new Error("The backup's header is not encrypted correctly.");
      }
      if (readJson(storageKeys.meta, null)) {
        const replace = window.confirm(
          "This browser already has a vault. Replacing it cannot be undone unless you exported it first. Continue?",
        );
        if (!replace) {
          setBusy(false);
          return;
        }
      }
      writeJson(storageKeys.meta, parsed.meta);
      writeJson(storageKeys.items, parsed.items);
      writeJson(storageKeys.settings, {
        count: 0,
        updatedAt: new Date().toISOString(),
      });
      setInfo("Restored. Open the vault and unlock it with the password from that backup.");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Restore an encrypted backup"
      subtitle="Replaces any vault already stored in this browser"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          <label className="btn" style={{ cursor: "pointer" }}>
            {busy ? "Reading…" : "Choose backup file"}
            <input
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleFile(file);
                event.target.value = "";
              }}
            />
          </label>
        </>
      }
    >
      <p className="small muted" style={{ marginBottom: 14 }}>
        Select the <code>tidy-vault-…json</code> file you exported. You will still need the password
        that was set when the backup was made; the file is useless without it.
      </p>
      {info ? (
        <div className="callout" style={{ borderColor: "var(--petrol)" }}>
          {info}
        </div>
      ) : null}
      {error ? (
        <div className="warn-strip" role="alert">
          {error}
        </div>
      ) : null}
    </Dialog>
  );
}
