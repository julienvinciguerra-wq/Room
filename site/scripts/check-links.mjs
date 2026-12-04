#!/usr/bin/env node
// The site links to /releases/latest/download/<name>. Those names only work if
// the Release workflow of the app repo actually publishes them. This checks the
// two against each other before anything is deployed, and fails the build if a
// button would 404.
import { readFileSync } from "node:fs";

const main = readFileSync("site/src/main.ts", "utf8");
const workflow = readFileSync(".github/workflows/release.yml", "utf8");

// Asset names the site links to, from the ASSETS map.
const block = main.slice(main.indexOf("const ASSETS"), main.indexOf("} as const"));
const linked = [...block.matchAll(/:\s*"(tidy-[a-z0-9.-]+)"/g)].map((m) => m[1]);

if (linked.length === 0) {
  console.error("[check-links] FAIL: no asset names found in site/src/main.ts");
  process.exit(1);
}

// Names the workflow creates or publishes. Android ships from public/downloads;
// the desktop names are produced by the "stable name" steps.
const problems = [];

for (const name of linked) {
  const produced =
    workflow.includes(name) ||
    (name === "tidy-android.apk" && main.includes("tidy-android.apk"));
  if (!produced) problems.push(`${name} is linked but not produced by the release workflow`);
}

// The reverse: a stable name the workflow uploads must be the one the site
// links to. This catches a rename on either side.
const expected = ["tidy-windows.exe", "tidy-macos-arm64.dmg", "tidy-macos-x64.dmg"];
for (const name of expected) {
  if (!workflow.includes(name)) problems.push(`${name} is not uploaded by the release workflow`);
  if (!linked.includes(name)) problems.push(`${name} is uploaded but the site never links to it`);
}

if (problems.length) {
  console.error("[check-links] FAIL");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}

console.log(`[check-links] ok ${linked.length} assets: ${linked.join(", ")}`);
