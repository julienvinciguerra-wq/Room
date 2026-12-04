import type { VaultItem, VaultKey } from "./vault";
import { readJson, storageKeys, writeJson } from "./storage";

export type BackupCheck = {
  id: string;
  label: string;
  detail: string;
  status: "ok" | "warn" | "bad";
  action?: string;
};

export function buildBackupCheck(options: {
  hasVault: boolean;
  vaultItems: number;
  lastBackup: string | null;
  cloudLabel: string;
}): BackupCheck[] {
  const { hasVault, vaultItems, lastBackup, cloudLabel } = options;
  const stale = !lastBackup
    ? null
    : Date.now() - new Date(lastBackup).getTime() > 14 * 24 * 3600 * 1000;

  return [
    {
      id: "vault",
      label: "Password and passkey records",
      detail: hasVault
        ? `${vaultItems} encrypted ${vaultItems === 1 ? "entry" : "entries"} in the vault`
        : "No vault yet, so there is nothing to back up",
      status: hasVault ? "ok" : "warn",
    },
    {
      id: "export",
      label: "Recent encrypted backup",
      detail: lastBackup
        ? stale
          ? `Last export ${new Date(lastBackup).toLocaleDateString()} — older than 14 days`
          : `Exported ${new Date(lastBackup).toLocaleDateString()}`
        : "Export a copy so a lost phone is not a lost vault",
      status: lastBackup ? (stale ? "warn" : "ok") : "bad",
    },
    {
      id: "cloud",
      label: `Off-device copy in ${cloudLabel || "your cloud folder"}`,
      detail: cloudLabel
        ? "This app saves the encrypted vault into that folder. Your provider's own app syncs it to every device."
        : "Set a cloud folder below to get automatic copies on all devices",
      status: cloudLabel ? "ok" : "warn",
    },
    {
      id: "passkeys",
      label: "Passkey rescue code",
      detail:
        "System passkeys live in iCloud Keychain or Google Password Manager. Check that each one is listed there — this vault keeps a recovery record, not the key itself.",
      status: "warn",
    },
    {
      id: "photos",
      label: "Photo originals",
      detail:
        "Phone cleaners cannot see your photo library. Use iCloud Photos or Google Photos for full-resolution backup, then the on-device sweep is safe.",
      status: "warn",
    },
  ];
}

export type SyncSettings = {
  cloudFolder: string;
  lastBackup: string | null;
  lastBackupSize: number;
  autoSave: boolean;
};

const DEFAULT_SYNC: SyncSettings = {
  cloudFolder: "",
  lastBackup: null,
  lastBackupSize: 0,
  autoSave: false,
};

export function getSyncSettings(): SyncSettings {
  return { ...DEFAULT_SYNC, ...readJson<Partial<SyncSettings>>(storageKeys.sync, {}) };
}

export function saveSyncSettings(patch: Partial<SyncSettings>): SyncSettings {
  const next = { ...getSyncSettings(), ...patch };
  writeJson(storageKeys.sync, next);
  return next;
}

/** Builds the portable, still-encrypted vault backup file. */
export async function makePortableBackup(vaultKey: VaultKey): Promise<Blob> {
  const meta = readJson<unknown>(storageKeys.meta, null);
  const items = readJson<unknown>(storageKeys.items, null);
  const files = readJson<unknown>(storageKeys.files, null);
  const payload = {
    app: "tidy",
    format: 1,
    createdAt: new Date().toISOString(),
    meta,
    items,
    files,
  };
  void vaultKey;
  return new Blob([JSON.stringify(payload, null, 1)], {
    type: "application/json",
  });
}

export type CloudProvider = {
  id: string;
  name: string;
  save: string;
  note: string;
  detail: string;
};

export const CLOUD_PROVIDERS: CloudProvider[] = [
  {
    id: "icloud",
    name: "iCloud Drive",
    save: "Files app → iCloud Drive → Tidy",
    note: "Turns on with your Apple ID; syncs to iPhone, iPad, and Mac.",
    detail:
      "Save the backup file into iCloud Drive once from the Files app. Every device signed into the same Apple ID then has the encrypted copy, and saving again overwrites the old one.",
  },
  {
    id: "gdrive",
    name: "Google Drive",
    save: "Files app → Google Drive → Tidy",
    note: "Works on Android and iPhone with the Google Drive app installed.",
    detail:
      "Save the backup into a Tidy folder in Google Drive. Drive's own sync (or your chosen folder sync on desktop) pushes it to your other devices without this app running.",
  },
  {
    id: "dropbox",
    name: "Dropbox",
    save: "Dropbox → Apps → Tidy",
    note: "Good if you already sync a desktop folder with your phone.",
    detail:
      "Dropbox syncs the folder automatically on every signed-in device, which makes it the closest thing to hands-free backup.",
  },
  {
    id: "folder",
    name: "A synced folder",
    save: "Nextcloud, OneDrive, Syncthing, or a NAS share",
    note: "Anything you already trust with files.",
    detail:
      "Choose the folder your sync client watches. The backup stays encrypted, so the provider never sees your passwords.",
  },
];

export function vaultStats(items: VaultItem[]) {
  return {
    total: items.length,
    passwords: items.filter((i) => i.kind === "password").length,
    passkeys: items.filter((i) => i.kind === "passkey").length,
    files: items.filter((i) => i.kind === "file").length,
    notes: items.filter((i) => i.kind === "note").length,
    fileBytes: items.reduce((sum, i) => sum + (i.fileSize ?? 0), 0),
  };
}
