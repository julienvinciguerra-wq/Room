/**
 * Local persistence. Everything here stays in this browser unless the person
 * explicitly downloads a backup or saves it to their own cloud folder.
 */

const NS = "tidy.";
const keys = {
  settings: `${NS}settings.v1`,
  items: `${NS}vault.items.v1`,
  meta: `${NS}vault.meta.v1`,
  guide: `${NS}guide.progress.v1`,
  plan: `${NS}sweep.plan.v1`,
  capacity: `${NS}sweep.capacity.v1`,
  sync: `${NS}sync.settings.v1`,
  files: `${NS}vault.files.v1`,
} as const;

export const storageKeys = keys;

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function clearVaultStorage(): void {
  removeKey(keys.items);
  removeKey(keys.meta);
  removeKey(keys.files);
}

export type { StorageKeys };
type StorageKeys = typeof keys;

/** A tiny change event so views can re-read after writes from dialogs. */
const bus = new EventTarget();

export function notify(scope: "vault" | "settings" | "guide" | "sweep" | "sync"): void {
  bus.dispatchEvent(new CustomEvent(scope));
}

export function subscribe(scope: string, handler: () => void): () => void {
  const wrapped = () => handler();
  bus.addEventListener(scope, wrapped);
  return () => bus.removeEventListener(scope, wrapped);
}
