// Minimal PNG reader/writer used only to strip the alpha channel.
// Apple rejects app icons with transparency, and Android launchers look wrong
// with rounded transparent corners, so those two sets are flattened onto the
// tile colour and re-encoded as RGB.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, inflateSync, crc32 } from "node:zlib";

function decode(file) {
  const buf = readFileSync(file);
  let pos = 8;
  let w = 0;
  let h = 0;
  let depth = 8;
  let colorType = 6;
  const chunks = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      depth = data[8];
      colorType = data[9];
    } else if (type === "IDAT") chunks.push(Buffer.from(data));
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  if (depth !== 8) throw new Error(`${file}: only 8-bit PNGs supported`);
  const bpp = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  if (!bpp) throw new Error(`${file}: unsupported colour type ${colorType}`);
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * bpp);
  let prev = Buffer.alloc(stride);
  let p = 0;
  for (let y = 0; y < h; y += 1) {
    const filter = raw[p];
    p += 1;
    const line = Buffer.from(raw.subarray(p, p + stride));
    p += stride;
    for (let x = 0; x < stride; x += 1) {
      const a = x >= bpp ? line[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      const v = line[x];
      if (filter === 1) line[x] = (v + a) & 255;
      else if (filter === 2) line[x] = (v + b) & 255;
      else if (filter === 3) line[x] = (v + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const pp = a + b - c;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - b);
        const pc = Math.abs(pp - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        line[x] = (v + pr) & 255;
      }
    }
    line.copy(out, y * stride);
    prev = line;
  }
  return { w, h, bpp, data: out };
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}

function encodeRgb(w, h, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  const stride = w * 3;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Flattens alpha onto a solid colour and writes an RGB PNG (no alpha channel). */
export function makeOpaque(file, background = [19, 74, 68]) {
  const { w, h, bpp, data } = decode(file);
  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0, j = 0; i < w * h; i += 1, j += bpp) {
    let r;
    let g;
    let b;
    let a = 255;
    if (bpp === 4) {
      r = data[j];
      g = data[j + 1];
      b = data[j + 2];
      a = data[j + 3];
    } else if (bpp === 3) {
      r = data[j];
      g = data[j + 1];
      b = data[j + 2];
    } else {
      r = g = b = data[j];
    }
    const t = a / 255;
    rgb[i * 3] = Math.round(r * t + background[0] * (1 - t));
    rgb[i * 3 + 1] = Math.round(g * t + background[1] * (1 - t));
    rgb[i * 3 + 2] = Math.round(b * t + background[2] * (1 - t));
  }
  writeFileSync(file, encodeRgb(w, h, rgb));
  return { w, h };
}
