const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const idx = BASE32.indexOf(char);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function isValidTotpSecret(secret: string): boolean {
  const clean = secret.replace(/[\s=-]/g, "");
  return clean.length >= 16 && /^[A-Z2-7]+$/i.test(clean);
}

/** RFC 6238 TOTP, 6 digits, 30 second step, SHA-1 (what most services enrol). */
export async function totpAt(
  secret: string,
  timestamp = Date.now(),
): Promise<{ code: string; secondsLeft: number; period: number }> {
  const period = 30;
  const counter = Math.floor(timestamp / 1000 / period);
  const keyBytes = base32Decode(secret);
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const message = new Uint8Array(8);
  let temp = counter;
  for (let i = 7; i >= 0; i -= 1) {
    message[i] = temp & 0xff;
    temp = Math.floor(temp / 256);
  }
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, message as BufferSource),
  );
  const offset = signature[signature.length - 1] & 0x0f;
  const binary =
    ((signature[offset] & 0x7f) << 24) |
    ((signature[offset + 1] & 0xff) << 16) |
    ((signature[offset + 2] & 0xff) << 8) |
    (signature[offset + 3] & 0xff);
  const code = String(binary % 1_000_000).padStart(6, "0");
  return {
    code,
    period,
    secondsLeft: period - (Math.floor(timestamp / 1000) % period),
  };
}
