/**
 * Zero-knowledge vault crypto.
 * PBKDF2-SHA256 key derivation + AES-GCM authenticated encryption.
 * Nothing leaves the browser and the password is never stored.
 */

export const KDF_ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export type Envelope = {
  v: 1;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  data: string;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  crypto.getRandomValues(out);
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations = KDF_ITERATIONS,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export type VaultKey = { key: CryptoKey; salt: string; iterations: number };

export async function createVaultKey(password: string): Promise<VaultKey> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(password, salt);
  return { key, salt: bytesToBase64(salt), iterations: KDF_ITERATIONS };
}

export async function updatePasswordCheck(): Promise<void> {
  // Kept intentionally empty: AES-GCM authentication is the password check.
  return Promise.resolve();
}

export async function encryptWithKey(
  plaintext: string,
  vaultKey: VaultKey,
): Promise<Envelope> {
  const iv = randomBytes(IV_BYTES);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    vaultKey.key,
    encoder.encode(plaintext),
  );
  return {
    v: 1,
    kdf: "PBKDF2-SHA256",
    iterations: vaultKey.iterations,
    salt: vaultKey.salt,
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(cipher)),
  };
}

export async function decryptWithKey(
  envelope: Envelope,
  vaultKey: VaultKey,
): Promise<string> {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(envelope.iv) as BufferSource },
    vaultKey.key,
    base64ToBytes(envelope.data) as BufferSource,
  );
  return decoder.decode(plain);
}

export async function encryptFile(
  bytes: Uint8Array,
  vaultKey: VaultKey,
): Promise<{ iv: string; data: string }> {
  const iv = randomBytes(IV_BYTES);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    vaultKey.key,
    bytes as BufferSource,
  );
  return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(cipher)) };
}

export async function decryptFile(
  iv: string,
  data: string,
  vaultKey: VaultKey,
): Promise<Uint8Array> {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(iv) as BufferSource },
    vaultKey.key,
    base64ToBytes(data) as BufferSource,
  );
  return new Uint8Array(plain);
}

export function isEnvelope(value: unknown): value is Envelope {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  return (
    e.v === 1 &&
    e.kdf === "PBKDF2-SHA256" &&
    typeof e.salt === "string" &&
    typeof e.iv === "string" &&
    typeof e.data === "string" &&
    typeof e.iterations === "number"
  );
}

/** Entropy-flavoured strength score from 0 to 4. */
export function passwordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  hint: string;
} {
  if (!password) return { score: 0, label: "", hint: "" };
  const classes =
    (/[a-z]/.test(password) ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/[0-9]/.test(password) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(password) ? 1 : 0);
  const bits = password.length * Math.log2(classes ? 26 + classes * 22 : 26);
  const common = /^(password|123456|qwerty|letmein|admin|welcome)/i.test(password);
  if (common || password.length < 8) {
    return { score: 1, label: "Weak", hint: "Use 12+ characters, or a passphrase." };
  }
  if (bits < 55) return { score: 2, label: "Fair", hint: "Add length or a few unrelated words." };
  if (bits < 75) return { score: 3, label: "Strong", hint: "Good. Length matters most." };
  return { score: 4, label: "Excellent", hint: "Great for a vault that holds everything." };
}

export function generatePassword(length = 20): string {
  const alphabet =
    "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+?";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}
