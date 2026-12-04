import {
  createVaultKey,
  encryptWithKey,
  decryptWithKey,
  encryptFile,
  decryptFile,
  isEnvelope,
  type Envelope,
  type VaultKey,
} from "./crypto";
import { readJson, writeJson, storageKeys, clearVaultStorage } from "./storage";
import { uid } from "./format";

export type ItemKind = "password" | "passkey" | "file" | "note";

export type PasskeyFields = {
  username: string;
  /** Public credential ID issued by the relying party. Public by design. */
  credentialId: string;
  /** The relying party the passkey was created for. */
  rpId: string;
  /** Optional: 2FA secret shown as live codes inside the vault. */
  totpSecret: string;
  backupCodes: string;
};

export type VaultItem = {
  id: string;
  kind: ItemKind;
  title: string;
  url: string;
  username: string;
  password: string;
  notes: string;
  tags: string[];
  passkey: PasskeyFields | null;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  fileIv?: string;
  fileData?: string;
  createdAt: string;
  updatedAt: string;
};

export type VaultMeta = {
  salt: string;
  iterations: number;
  check: Envelope;
  createdAt: string;
  hint: string;
};

export type StoredVault = {
  items: Envelope;
  meta: VaultMeta;
};

function emptyItem(kind: ItemKind): VaultItem {
  const now = new Date().toISOString();
  return {
    id: uid(kind),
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
    createdAt: now,
    updatedAt: now,
  };
}

export function newItem(kind: ItemKind, patch: Partial<VaultItem> = {}): VaultItem {
  return { ...emptyItem(kind), ...patch };
}

export function getMeta(): VaultMeta | null {
  return readJson<VaultMeta | null>(storageKeys.meta, null);
}

export function hasVault(): boolean {
  return Boolean(getMeta());
}

export function lockVaultKey(): void {
  clearVaultStorage();
}

/** Unlocks with the password by proving AES-GCM authentication on a known check value. */
export async function unlock(password: string): Promise<VaultKey> {
  const meta = getMeta();
  if (!meta) throw new Error("No vault exists in this browser yet.");
  const saltBytes = Uint8Array.from(atob(meta.salt), (c) => c.charCodeAt(0));
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: saltBytes, iterations: meta.iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const vaultKey: VaultKey = { key, salt: meta.salt, iterations: meta.iterations };
  let check: string;
  try {
    check = await decryptWithKey(meta.check, vaultKey);
  } catch {
    throw new Error("That password did not unlock the vault.");
  }
  if (check !== "tidy-vault-check") throw new Error("That password did not unlock the vault.");
  return vaultKey;
}

export async function createVault(password: string, hint = ""): Promise<VaultKey> {
  const vaultKey = await createVaultKey(password);
  const items: VaultItem[] = [];
  const meta: VaultMeta = {
    salt: vaultKey.salt,
    iterations: vaultKey.iterations,
    check: await encryptWithKey("tidy-vault-check", vaultKey),
    createdAt: new Date().toISOString(),
    hint,
  };
  const written =
    writeJson(storageKeys.meta, meta) &&
    writeJson(storageKeys.items, await encryptWithKey(JSON.stringify(items), vaultKey));
  if (!written) throw new Error("This browser refused to store the vault (storage may be full).");
  return vaultKey;
}

export async function loadItems(vaultKey: VaultKey): Promise<VaultItem[]> {
  const env = readJson<Envelope | null>(storageKeys.items, null);
  if (!env || !isEnvelope(env)) return [];
  try {
    const plain = await decryptWithKey(env, vaultKey);
    const parsed = JSON.parse(plain) as VaultItem[];
    return Array.isArray(parsed) ? parsed.map(normalizeItem) : [];
  } catch {
    throw new Error("The stored vault is damaged or was written with another password.");
  }
}

export async function saveItems(items: VaultItem[], vaultKey: VaultKey): Promise<void> {
  const env = await encryptWithKey(JSON.stringify(items), vaultKey);
  if (!writeJson(storageKeys.items, env)) {
    throw new Error(
      "Could not save: browser storage is full. Remove a vault file or download a backup.",
    );
  }
}

export async function addFileToItem(
  item: VaultItem,
  file: File,
  vaultKey: VaultKey,
): Promise<VaultItem> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const enc = await encryptFile(bytes, vaultKey);
  return {
    ...item,
    kind: "file",
    fileName: file.name,
    fileType: file.type || "application/octet-stream",
    fileSize: file.size,
    fileIv: enc.iv,
    fileData: enc.data,
    updatedAt: new Date().toISOString(),
  };
}

export async function readFileFromItem(
  item: VaultItem,
  vaultKey: VaultKey,
): Promise<Uint8Array> {
  if (!item.fileIv || !item.fileData) throw new Error("This entry has no attached file.");
  return decryptFile(item.fileIv, item.fileData, vaultKey);
}

function normalizeItem(item: VaultItem): VaultItem {
  return {
    ...emptyItem(item.kind),
    ...item,
    tags: Array.isArray(item.tags) ? item.tags : [],
    passkey: item.passkey ?? null,
  };
}

export type { Envelope, VaultKey };
