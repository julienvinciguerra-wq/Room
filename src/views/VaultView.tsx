import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "../components/Dialog";
import {
  IconCheck,
  IconClock,
  IconCopy,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFile,
  IconKey,
  IconLock,
  IconNote,
  IconPlus,
  IconSearch,
  IconShield,
  IconTrash,
  IconUpload,
  IconWarn,
} from "../components/icons";
import {
  generatePassword,
  passwordStrength,
  type VaultKey,
} from "../lib/crypto";
import { downloadBlob, formatBytes, hostOf, stamp } from "../lib/format";
import { totpAt, isValidTotpSecret } from "../lib/totp";
import {
  addFileToItem,
  createVault,
  getMeta,
  hasVault,
  loadItems,
  readFileFromItem,
  saveItems,
  unlock,
  type ItemKind,
  type VaultItem,
} from "../lib/vault";
import { writeJson, storageKeys, notify } from "../lib/storage";
import type { View } from "../App";

const KIND_META: Record<ItemKind, { label: string; icon: typeof IconKey }> = {
  password: { label: "Password", icon: IconKey },
  passkey: { label: "Passkey", icon: IconShield },
  file: { label: "File", icon: IconFile },
  note: { label: "Secure note", icon: IconNote },
};

export function VaultView({ go }: { go: (view: View) => void }) {
  const [vaultKey, setVaultKey] = useState<VaultKey | null>(null);
  const [items, setItems] = useState<VaultItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!vaultKey) return;
    loadItems(vaultKey)
      .then(setItems)
      .catch((err: Error) => setError(err.message));
  }, [vaultKey]);

  if (!vaultKey) {
    return (
      <VaultGate
        onUnlocked={(key, loaded) => {
          setVaultKey(key);
          setItems(loaded);
        }}
      />
    );
  }

  return (
    <VaultBody
      vaultKey={vaultKey}
      items={items}
      setItems={setItems}
      error={error}
      busy={busy}
      setBusy={setBusy}
      onLock={() => {
        setVaultKey(null);
        setItems([]);
        setError("");
      }}
      go={go}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Gate                                                                */
/* ------------------------------------------------------------------ */

function VaultGate({ onUnlocked }: { onUnlocked: (key: VaultKey, items: VaultItem[]) => void }) {
  const existing = useMemo(() => hasVault(), []);
  const [mode, setMode] = useState<"unlock" | "create">(existing ? "unlock" : "create");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [hint, setHint] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const strength = passwordStrength(password);
  const meta = useMemo(() => (existing ? getMeta() : null), [existing]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (mode === "create") {
      if (password.length < 10) {
        setError("Use at least 10 characters. Nothing can recover this vault if you forget it.");
        return;
      }
      if (password !== confirm) {
        setError("The two passwords don't match.");
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === "create") {
        const key = await createVault(password, hint);
        const created: VaultItem[] = [];
        await saveItems(created, key);
        onUnlocked(key, created);
      } else {
        const key = await unlock(password);
        onUnlocked(key, await loadItems(key));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the vault.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gate">
      <div className="gate-copy">
        <div className="eyebrow">Encrypted vault</div>
        <h1>Everything you cannot afford to lose.</h1>
        <p>
          Passwords, passkey records, recovery codes, scans of IDs and licences. Encrypted in this
          browser before anything is written down, and never sent to a server by this app.
        </p>
        <ul className="gate-points">
          <li>
            <IconLock />
            <span>
              <strong>AES-256-GCM</strong> with a key derived from your password using PBKDF2. The
              password itself is never stored.
            </span>
          </li>
          <li>
            <IconShield />
            <span>
              <strong>Zero knowledge by design.</strong> Even if you back the file up to iCloud or
              Drive, the provider gets ciphertext.
            </span>
          </li>
          <li>
            <IconKey />
            <span>
              <strong>Passkeys stay where they work.</strong> Store the public ID, the site, and
              recovery codes. The secret key never leaves iCloud Keychain or Google Password
              Manager.
            </span>
          </li>
          <li>
            <IconClock />
            <span>
              <strong>2FA codes work offline.</strong> Add a TOTP secret and the vault shows live
              codes with a countdown.
            </span>
          </li>
        </ul>
      </div>

      <form className="gate-form" onSubmit={submit}>
        <h2>{mode === "create" ? "Create your vault" : "Unlock the vault"}</h2>
        <p>
          {mode === "create"
            ? "Choose one strong password. It is the only key."
            : "This browser has an encrypted vault stored locally."}
        </p>

        {mode === "create" ? (
          <div className="warn-strip">
            No reset. No recovery email. If you lose this password, the data is unreadable —
            that is what makes it safe. Save it in your phone's password manager.
          </div>
        ) : null}

        {mode === "unlock" && meta?.hint ? (
          <div className="callout" style={{ marginBottom: 14 }}>
            Hint you saved: <strong>{meta.hint}</strong>
          </div>
        ) : null}

        <label className="field">
          <span>Vault password</span>
          <div style={{ position: "relative" }}>
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === "create" ? "At least 10 characters" : "Your password"}
              autoComplete={mode === "create" ? "new-password" : "current-password"}
              autoFocus
            />
            <button
              type="button"
              className="btn-quiet"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Hide password" : "Show password"}
              style={{ position: "absolute", right: 4, top: 4 }}
            >
              {show ? <IconEyeOff /> : <IconEye />}
            </button>
          </div>
        </label>

        {mode === "create" ? (
          <>
            {password ? (
              <div className="strength" aria-live="polite">
                {[1, 2, 3, 4].map((n) => (
                  <i
                    key={n}
                    className={
                      n <= strength.score
                        ? strength.score <= 1
                          ? "on weak"
                          : strength.score === 2
                            ? "on mid"
                            : "on"
                        : ""
                    }
                  />
                ))}
                <span>{strength.label}</span>
              </div>
            ) : null}
            {password ? <p className="small muted" style={{ marginTop: 6 }}>{strength.hint}</p> : null}
            <label className="field" style={{ marginTop: 14 }}>
              <span>Repeat password</span>
              <input
                type={show ? "text" : "password"}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label className="field">
              <span>Optional hint (stored unencrypted, so keep it vague)</span>
              <input
                type="text"
                value={hint}
                onChange={(event) => setHint(event.target.value)}
                placeholder="e.g. the four-word line from the notebook"
              />
            </label>
          </>
        ) : null}

        {error ? (
          <div className="warn-strip" role="alert">
            {error}
          </div>
        ) : null}

        <button className="btn" style={{ width: "100%" }} disabled={busy} type="submit">
          {busy ? "Working…" : mode === "create" ? "Create vault" : "Unlock"}
        </button>

        <button
          type="button"
          className="btn-quiet"
          style={{ marginTop: 10, width: "100%" }}
          onClick={() => {
            setMode(mode === "create" ? "unlock" : "create");
            setError("");
          }}
        >
          {mode === "create"
            ? existing
              ? "I already have a vault — unlock it"
              : ""
            : "Create a different vault in this browser"}
        </button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Body                                                                */
/* ------------------------------------------------------------------ */

function VaultBody({
  vaultKey,
  items,
  setItems,
  error,
  busy,
  setBusy,
  onLock,
  go,
}: {
  vaultKey: VaultKey;
  items: VaultItem[];
  setItems: (items: VaultItem[]) => void;
  error: string;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onLock: () => void;
  go: (view: View) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ItemKind | "all">("all");
  const [editing, setEditing] = useState<VaultItem | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((item) => (filter === "all" ? true : item.kind === filter))
      .filter((item) => {
        if (!q) return true;
        return [item.title, item.username, item.url, item.notes, item.fileName, ...item.tags]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q));
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [items, query, filter]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: items.length };
    for (const item of items) map[item.kind] = (map[item.kind] ?? 0) + 1;
    return map;
  }, [items]);

  async function persist(next: VaultItem[]) {
    const previous = items;
    setItems(next);
    writeJson(storageKeys.settings, {
      count: next.length,
      updatedAt: new Date().toISOString(),
    });
    try {
      await saveItems(next, vaultKey);
    } catch (err) {
      setItems(previous);
      setNotice(err instanceof Error ? err.message : "Could not save.");
    }
  }

  function saveEntry(next: VaultItem) {
    const exists = items.some((item) => item.id === next.id);
    const payload = { ...next, updatedAt: new Date().toISOString() };
    void persist(exists ? items.map((i) => (i.id === next.id ? payload : i)) : [...items, payload]);
    setEditing(null);
    setToast(exists ? "Entry updated" : "Entry saved");
    notify("vault");
  }

  function remove(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    if (!window.confirm(`Delete “${item.title || "this entry"}”? This cannot be undone.`)) return;
    void persist(items.filter((i) => i.id !== id));
    setToast("Entry deleted");
    notify("vault");
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setToast(`${label} copied`);
    } catch {
      setToast("Clipboard blocked — select and copy manually");
    }
  }

  async function startFileEntry(file: File) {
    setBusy(true);
    try {
      const base: VaultItem = {
        id: `file_${crypto.randomUUID().slice(0, 8)}`,
        kind: "file",
        title: file.name.replace(/\.[^.]+$/, ""),
        url: "",
        username: "",
        password: "",
        notes: "",
        tags: [],
        passkey: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const withFile = await addFileToItem(base, file, vaultKey);
      setEditing(withFile);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not encrypt that file.");
    } finally {
      setBusy(false);
    }
  }

  async function download(item: VaultItem) {
    try {
      const bytes = await readFileFromItem(item, vaultKey);
      const buffer = new Uint8Array(bytes).buffer;
      downloadBlob(
        item.fileName ?? `${item.title || "file"}.bin`,
        new Blob([buffer], { type: item.fileType ?? "application/octet-stream" }),
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not decrypt that file.");
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Unlocked in this tab</div>
          <h1>Vault</h1>
          <p className="lede">
            {items.length} {items.length === 1 ? "entry" : "entries"}, encrypted with your password.
            Locking clears the key from memory.
          </p>
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={onLock}>
            <IconLock /> Lock vault
          </button>
          <button className="btn" onClick={() => setEditing(newEmpty("password"))}>
            <IconPlus /> New entry
          </button>
        </div>
      </div>

      {error ? (
        <div className="warn-strip" role="alert">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="warn-strip" role="alert">
          {notice}
          <button className="btn-quiet" onClick={() => setNotice("")} style={{ float: "right" }}>
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="vault-toolbar">
        <div className="vault-tools-left">
          <div className="vault-search">
            <IconSearch />
            <input
              type="search"
              placeholder="Search titles, sites, notes"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search vault"
            />
          </div>
          <div className="vault-add" role="group" aria-label="Add entry">
            {(["password", "passkey", "file", "note"] as ItemKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  if (kind === "file") fileInput.current?.click();
                  else setEditing(newEmpty(kind));
                }}
                disabled={busy}
              >
                {KIND_META[kind].label}
              </button>
            ))}
          </div>
          <input
            ref={fileInput}
            type="file"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void startFileEntry(file);
              event.target.value = "";
            }}
          />
        </div>
        <div className="capacity-chips" role="group" aria-label="Filter by type">
          {(["all", "password", "passkey", "file", "note"] as const).map((kind) => (
            <button
              key={kind}
              className="chip"
              aria-pressed={filter === kind}
              onClick={() => setFilter(kind)}
              type="button"
            >
              {kind === "all" ? "All" : KIND_META[kind].label} {counts[kind] ?? 0}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty">
          <h3>An empty vault, for about ten seconds</h3>
          <p>
            Start with the account you would panic about losing: your email password and its backup
            codes. Then add one passkey record and one scanned document.
          </p>
          <div className="btn-row" style={{ justifyContent: "center" }}>
            <button className="btn" onClick={() => setEditing(newEmpty("password"))}>
              <IconPlus /> Add your first entry
            </button>
            <button className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
              <IconUpload /> Store an important file
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <h3>Nothing matches that</h3>
          <p>Try another word, or clear the type filter.</p>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="item-list">
          {filtered.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              revealed={revealed.has(item.id)}
              onReveal={() =>
                setRevealed((prev) => {
                  const next = new Set(prev);
                  if (next.has(item.id)) next.delete(item.id);
                  else next.add(item.id);
                  return next;
                })
              }
              onCopy={copy}
              onEdit={() => setEditing(item)}
              onDelete={() => remove(item.id)}
              onDownload={() => void download(item)}
            />
          ))}
        </div>
      )}

      <div className="section cols">
        <div className="panel" style={{ padding: "16px 18px" }}>
          <h3 style={{ fontSize: 16, marginBottom: 8 }}>What belongs here, and what does not</h3>
          <p className="small muted" style={{ lineHeight: 1.6 }}>
            <strong style={{ color: "var(--ink)" }}>Do:</strong> recovery codes, software licence
            keys, scans of documents, the public ID of a passkey, and the login details you type by
            hand. <strong style={{ color: "var(--ink)" }}>Do not:</strong> the private key material
            of a system passkey — the operating system deliberately never exports it. Keep passkeys
            in iCloud Keychain or Google Password Manager, and keep a recovery record here.
          </p>
        </div>
        <div className="panel" style={{ padding: "16px 18px" }}>
          <h3 style={{ fontSize: 16, marginBottom: 8 }}>Make it survive a lost phone</h3>
          <p className="small muted" style={{ marginBottom: 12 }}>
            Download an encrypted backup and put it in a cloud folder you already own. It stays
            ciphertext.
          </p>
          <div className="btn-row">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const meta = getMeta();
                const payload = { app: "tidy", meta, items: "download from Sync view" };
                void payload;
                go("sync");
              }}
            >
              Set up sync
            </button>
            <button className="btn btn-sm" onClick={() => void downloadCsv(items)}>
              <IconDownload style={{ width: 14, height: 14 }} /> Export CSV of titles
            </button>
          </div>
        </div>
      </div>

      {editing ? (
        <EntryDialog
          item={editing}
          items={items}
          onClose={() => setEditing(null)}
          onSave={saveEntry}
          vaultKey={vaultKey}
        />
      ) : null}
      {toast ? <div className="toast">{toast}</div> : null}
      <span className="visually-hidden" aria-live="polite">
        {toast}
      </span>
    </>
  );
}

function newEmpty(kind: ItemKind): VaultItem {
  return {
    id: `${kind}_${crypto.randomUUID().slice(0, 8)}`,
    kind,
    title: "",
    url: "",
    username: "",
    password: "",
    notes: "",
    tags: [],
    passkey:
      kind === "passkey"
        ? { username: "", credentialId: "", rpId: "", totpSecret: "", backupCodes: "" }
        : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

async function downloadCsv(items: VaultItem[]) {
  const rows = [
    ["title", "kind", "username", "url", "updated"],
    ...items.map((i) => [
      i.title,
      i.kind,
      i.username,
      i.url,
      new Date(i.updatedAt).toLocaleDateString(),
    ]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  downloadBlob(`tidy-vault-index-${stamp()}.csv`, new Blob([csv], { type: "text/csv" }));
}

/* ------------------------------------------------------------------ */
/* Row                                                                 */
/* ------------------------------------------------------------------ */

function ItemRow({
  item,
  revealed,
  onReveal,
  onCopy,
  onEdit,
  onDelete,
  onDownload,
}: {
  item: VaultItem;
  revealed: boolean;
  onReveal: () => void;
  onCopy: (value: string, label: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onDownload: () => void;
}) {
  const Icon = KIND_META[item.kind].icon;
  const [totp, setTotp] = useState<string>("");

  useEffect(() => {
    const secret = item.passkey?.totpSecret;
    if (!secret || !isValidTotpSecret(secret)) return;
    let alive = true;
    const tick = async () => {
      const result = await totpAt(secret);
      if (alive) setTotp(result.code);
    };
    void tick();
    const timer = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [item.passkey?.totpSecret]);

  return (
    <div
      className="item"
      role="button"
      tabIndex={0}
      onClick={onEdit}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onEdit();
        }
      }}
      aria-label={`Edit ${item.title || "entry"}`}
    >
      <div className="item-icon">
        <Icon />
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="item-title">{item.title || "Untitled"}</div>
        <div className="item-sub">
          {item.kind === "file"
            ? `${item.fileName ?? "File"} · ${formatBytes(item.fileSize ?? 0)}`
            : item.kind === "passkey"
              ? `${item.passkey?.rpId || "No site"} · ${item.username || "no account saved"}`
              : [item.username, item.url ? hostOf(item.url) : ""].filter(Boolean).join(" · ") ||
                item.notes.slice(0, 60) ||
                KIND_META[item.kind].label}
        </div>
      </div>
      <div className="item-secret" onClick={(event) => event.stopPropagation()}>
        {item.kind === "password" ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span>{revealed ? item.password : "••••••••••"}</span>
            <button
              className="btn-quiet"
              onClick={onReveal}
              aria-label={revealed ? "Hide password" : "Show password"}
            >
              {revealed ? <IconEyeOff /> : <IconEye />}
            </button>
          </span>
        ) : item.passkey?.totpSecret && totp ? (
          <span className="totp" title="Current 2FA code">
            {totp.slice(0, 3)} {totp.slice(3)}
          </span>
        ) : null}
      </div>
      <div className="item-actions" onClick={(event) => event.stopPropagation()}>
        {item.kind === "password" ? (
          <button
            className="icon-btn"
            onClick={() => onCopy(item.password, "Password")}
            aria-label="Copy password"
            title="Copy password"
          >
            <IconCopy />
          </button>
        ) : null}
        {item.kind === "passkey" && item.passkey?.totpSecret ? (
          <button
            className="icon-btn"
            onClick={() => onCopy(totp, "Code")}
            aria-label="Copy current code"
            title="Copy current 2FA code"
          >
            <IconCopy />
          </button>
        ) : null}
        {item.kind === "file" ? (
          <button
            className="icon-btn"
            onClick={onDownload}
            aria-label="Decrypt and download file"
            title="Decrypt and download"
          >
            <IconDownload />
          </button>
        ) : null}
        <button
          className="icon-btn"
          onClick={onDelete}
          aria-label="Delete entry"
          title="Delete"
        >
          <IconTrash />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Entry dialog                                                        */
/* ------------------------------------------------------------------ */

function EntryDialog({
  item,
  items,
  onClose,
  onSave,
  vaultKey,
}: {
  item: VaultItem;
  items: VaultItem[];
  onClose: () => void;
  onSave: (item: VaultItem) => void;
  vaultKey: VaultKey;
}) {
  const [draft, setDraft] = useState<VaultItem>(item);
  const [showPassword, setShowPassword] = useState(false);
  const [fileError, setFileError] = useState("");
  const [adding, setAdding] = useState(false);
  const replaceInput = useRef<HTMLInputElement>(null);
  const strength = passwordStrength(draft.password);
  const duplicateTitle = items.some(
    (other) =>
      other.id !== draft.id &&
      other.title.trim().toLowerCase() === draft.title.trim().toLowerCase() &&
      draft.title.trim().length > 0,
  );
  const isNew = !items.some((other) => other.id === draft.id);

  const set = <K extends keyof VaultItem>(key: K, value: VaultItem[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const setPasskey = (patch: Partial<NonNullable<VaultItem["passkey"]>>) =>
    setDraft((prev) => ({
      ...prev,
      passkey: {
        username: "",
        credentialId: "",
        rpId: "",
        totpSecret: "",
        backupCodes: "",
        ...prev.passkey,
        ...patch,
      },
    }));

  async function replaceFile(file: File) {
    setFileError("");
    setAdding(true);
    try {
      const next = await addFileToItem(draft, file, vaultKey);
      setDraft(next);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Could not encrypt that file.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <Dialog
      title={isNew ? `New ${KIND_META[draft.kind].label.toLowerCase()}` : "Edit entry"}
      subtitle={isNew ? "Encrypted the moment you save." : `Updated ${new Date(draft.updatedAt).toLocaleString()}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn"
            onClick={() => onSave(draft)}
            disabled={!draft.title.trim() || adding}
          >
            <IconCheck style={{ width: 15, height: 15 }} /> Save entry
          </button>
        </>
      }
    >
      <label className="field">
        <span>Title</span>
        <input
          type="text"
          value={draft.title}
          onChange={(event) => set("title", event.target.value)}
          placeholder={
            draft.kind === "passkey"
              ? "e.g. GitHub passkey"
              : draft.kind === "file"
                ? "e.g. Passport scan"
                : "e.g. Personal email"
          }
        />
      </label>
      {duplicateTitle ? (
        <p className="small" style={{ color: "#973716", marginTop: -8, marginBottom: 12 }}>
          <IconWarn style={{ width: 13, height: 13, verticalAlign: "-2px" }} /> Another entry
          already uses this title.
        </p>
      ) : null}

      {draft.kind === "password" || draft.kind === "passkey" ? (
        <>
          <div className="field-row">
            <label className="field">
              <span>Site or app</span>
              <input
                type="url"
                value={draft.url}
                onChange={(event) => set("url", event.target.value)}
                placeholder="https://example.com"
              />
            </label>
            <label className="field">
              <span>Username or email</span>
              <input
                type="text"
                value={draft.kind === "passkey" ? draft.passkey?.username ?? "" : draft.username}
                onChange={(event) =>
                  draft.kind === "passkey"
                    ? setPasskey({ username: event.target.value })
                    : set("username", event.target.value)
                }
                autoComplete="off"
              />
            </label>
          </div>
        </>
      ) : null}

      {draft.kind === "password" ? (
        <label className="field">
          <span>Password</span>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type={showPassword ? "text" : "password"}
              value={draft.password}
              onChange={(event) => set("password", event.target.value)}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              style={{ width: 36, height: 36, flex: "none" }}
            >
              {showPassword ? <IconEyeOff /> : <IconEye />}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ flex: "none" }}
              onClick={() => {
                set("password", generatePassword(20));
                setShowPassword(true);
              }}
            >
              Generate
            </button>
          </div>
          {draft.password ? (
            <div className="strength">
              {[1, 2, 3, 4].map((n) => (
                <i
                  key={n}
                  className={
                    n <= strength.score
                      ? strength.score <= 1
                        ? "on weak"
                        : strength.score === 2
                          ? "on mid"
                          : "on"
                      : ""
                  }
                />
              ))}
              <span>{strength.label}</span>
            </div>
          ) : null}
        </label>
      ) : null}

      {draft.kind === "passkey" ? (
        <>
          <div className="warn-strip">
            A passkey's private key cannot be exported by iOS or Android, and this app will never ask
            for it. Record the public credential ID, the site, and your backup codes so you can
            recover access and prove ownership.
          </div>
          <div className="field-row">
            <label className="field">
              <span>Passkey site (relying party ID)</span>
              <input
                type="text"
                value={draft.passkey?.rpId ?? ""}
                onChange={(event) => setPasskey({ rpId: event.target.value })}
                placeholder="github.com"
              />
            </label>
            <label className="field">
              <span>Public credential ID</span>
              <input
                type="text"
                value={draft.passkey?.credentialId ?? ""}
                onChange={(event) => setPasskey({ credentialId: event.target.value })}
                placeholder="From the site's security settings"
                spellCheck={false}
              />
            </label>
          </div>
          <label className="field">
            <span>2FA secret (TOTP) — optional, shows live codes</span>
            <input
              type="text"
              value={draft.passkey?.totpSecret ?? ""}
              onChange={(event) => setPasskey({ totpSecret: event.target.value.trim() })}
              placeholder="e.g. JBSWY3DPEHPK3PXP"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          {draft.passkey?.totpSecret && !isValidTotpSecret(draft.passkey.totpSecret) ? (
            <p className="small" style={{ color: "#973716", marginTop: -8, marginBottom: 12 }}>
              That does not look like a valid base32 TOTP secret.
            </p>
          ) : null}
          <label className="field">
            <span>Backup codes</span>
            <textarea
              value={draft.passkey?.backupCodes ?? ""}
              onChange={(event) => setPasskey({ backupCodes: event.target.value })}
              placeholder="One code per line"
              rows={3}
            />
          </label>
        </>
      ) : null}

      {draft.kind === "file" ? (
        <div className="field">
          <span>Encrypted attachment</span>
          {draft.fileData ? (
            <div
              className="panel"
              style={{ padding: "12px 14px", display: "flex", gap: 12, alignItems: "center" }}
            >
              <div className="item-icon">
                <IconFile />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="item-title" style={{ fontSize: 13.5 }}>
                  {draft.fileName}
                </div>
                <div className="item-sub">
                  {formatBytes(draft.fileSize ?? 0)} · AES-GCM ciphertext at rest
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => replaceInput.current?.click()}
                disabled={adding}
              >
                Replace
              </button>
            </div>
          ) : (
            <div className="drop" style={{ padding: "18px 16px" }}>
              <p style={{ marginBottom: 10 }}>
                Choose a document, photo of an ID, or licence file. It is encrypted before it is
                stored.
              </p>
              <button
                type="button"
                className="btn btn-coral btn-sm"
                onClick={() => replaceInput.current?.click()}
                disabled={adding}
              >
                <IconUpload style={{ width: 14, height: 14 }} />
                {adding ? "Encrypting…" : "Choose file"}
              </button>
            </div>
          )}
          <input
            ref={replaceInput}
            type="file"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void replaceFile(file);
              event.target.value = "";
            }}
          />
          {fileError ? (
            <p className="small" style={{ color: "#973716" }}>
              {fileError}
            </p>
          ) : null}
          <p className="hint" style={{ marginTop: 6 }}>
            Large files count against this browser's storage quota (usually 5 MB here). For anything
            bigger, keep the file in your cloud folder and store its location in the notes.
          </p>
        </div>
      ) : null}

      <label className="field">
        <span>Notes</span>
        <textarea
          value={draft.notes}
          onChange={(event) => set("notes", event.target.value)}
          placeholder={
            draft.kind === "note"
              ? "The whole point of a secure note: write it here."
              : "Recovery steps, account numbers, where the original is kept"
          }
          rows={draft.kind === "note" ? 6 : 3}
        />
      </label>

      <label className="field">
        <span>Tags (comma separated)</span>
        <input
          type="text"
          value={draft.tags.join(", ")}
          onChange={(event) =>
            set(
              "tags",
              event.target.value
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean),
            )
          }
          placeholder="finance, family, work"
        />
      </label>
    </Dialog>
  );
}
