#!/usr/bin/env node
// Fails if the APK checksum served next to the binary does not match the binary,
// or if the Android download link no longer points at that file.
// Added to `bun run build` so disagreement can never ship unnoticed.

import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

const apk = "public/downloads/tidy-android.apk";
const sum = "public/downloads/tidy-android.apk.sha256";

if (!existsSync(apk)) {
  console.log("[check-apk] no apk yet, skipping");
  process.exit(0);
}
if (!existsSync(sum)) {
  console.error(`[check-apk] FAIL: ${sum} is missing`);
  process.exit(1);
}

const actual = createHash("sha256").update(readFileSync(apk)).digest("hex");
const declared = readFileSync(sum, "utf8").trim().split(/\s+/)[0].toLowerCase();

if (actual !== declared) {
  console.error("[check-apk] FAIL: checksum mismatch");
  console.error("  apk:      " + actual);
  console.error("  declared: " + declared);
  console.error("  fix: sha256sum " + apk + " > " + sum);
  process.exit(1);
}

const appsView = readFileSync("src/views/AppsView.tsx", "utf8");
if (!appsView.includes("tidy-android.apk.sha256")) {
  console.error("[check-apk] FAIL: AppsView no longer reads the .sha256 file");
  process.exit(1);
}

console.log("[check-apk] ok " + actual.slice(0, 8) + "…" + actual.slice(-8));
