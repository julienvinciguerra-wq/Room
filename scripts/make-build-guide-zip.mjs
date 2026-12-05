// Package docs/build-guide/ into a zip the user can download.
//
// The zip holds the guide as Markdown, plus the same guide as a single HTML file
// that opens with a double click (no server, no internet). The HTML is generated
// here, from the Markdown, so the two can never drift apart.
//
//   node scripts/make-build-guide-zip.mjs
//
// Output: artifacts/tidy-guida-build.zip

import { mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";

const root = resolve(".");
const src = join(root, "docs", "build-guide");
// Outside the repository: the zip is an artifact handed to the user, not source.
const out = join(root, "..", "tidy-guida-build");

if (!existsSync(src)) {
  console.error("docs/build-guide is missing");
  process.exit(1);
}

const files = readdirSync(src).filter((f) => /\.(md|sh|ps1)$/.test(f)).sort();

// ---------- a very small Markdown renderer ----------
// Enough for the guide: headings, paragraphs, lists, tables, code, links, inline code,
// bold and italics. Not a general-purpose library, and it says so.

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(text) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  // <https://example.com> — autolink, must run before the generic link rule.
  s = s.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, (_, url) => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const external = /^https?:|^mailto:/.test(href);
    return `<a href="${href}"${external ? ' target="_blank" rel="noopener"' : ""}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  return s;
}

function render(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let i = 0;

  const flushParagraph = (buf) => {
    if (buf.length) html.push(`<p>${inline(buf.join(" "))}</p>`);
    buf.length = 0;
  };
  const para = [];

  while (i < lines.length) {
    const line = lines[i];

    // fenced code
    if (/^```/.test(line)) {
      flushParagraph(para);
      const lang = line.slice(3).trim();
      const body = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]);
      i++;
      html.push(
        `<pre${lang ? ` data-lang="${esc(lang)}"` : ""}><code>${esc(body.join("\n"))}</code></pre>`,
      );
      continue;
    }

    // table
    if (/^\|/.test(line) && /^\|\s*-{2,}/.test(lines[i + 1] || "")) {
      flushParagraph(para);
      const cells = (row) =>
        row
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const body = [];
      while (i < lines.length && /^\|/.test(lines[i])) body.push(cells(lines[i++]));
      html.push(
        "<table><thead><tr>" +
          head.map((c) => `<th>${inline(c)}</th>`).join("") +
          "</tr></thead><tbody>" +
          body.map((r) => "<tr>" + r.map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") +
          "</tbody></table>",
      );
      continue;
    }

    // heading
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushParagraph(para);
      const level = h[1].length;
      const text = h[2];
      const id = text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-|-$/g, "");
      html.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      i++;
      continue;
    }

    // horizontal rule
    if (/^---+$/.test(line.trim())) {
      flushParagraph(para);
      html.push("<hr />");
      i++;
      continue;
    }

    // blockquote
    if (/^>\s?/.test(line)) {
      flushParagraph(para);
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      html.push(`<blockquote>${render(buf.join("\n"))}</blockquote>`);
      continue;
    }

    // list (possibly nested by two spaces)
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      flushParagraph(para);
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const raw = lines[i];
        const indent = raw.match(/^(\s*)/)[1].length;
        const content = raw.replace(/^\s*([-*]|\d+\.)\s+/, "");
        // continuation lines, indented further than the marker
        i++;
        const cont = [];
        while (
          i < lines.length &&
          lines[i].trim() &&
          !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) &&
          !/^#{1,4}\s/.test(lines[i]) &&
          !/^```/.test(lines[i]) &&
          !/^\|/.test(lines[i]) &&
          (lines[i].match(/^(\s*)/)[1].length > indent)
        ) {
          cont.push(lines[i].trim());
          i++;
        }
        items.push({ indent, html: inline([content, ...cont].join(" ")) });
      }
      const tag = ordered ? "ol" : "ul";
      let buf = "";
      let depth = 0;
      for (const it of items) {
        const d = Math.floor(it.indent / 2);
        while (depth < d) {
          buf += `<${tag}>`;
          depth++;
        }
        while (depth > d) {
          buf += `</${tag}>`;
          depth--;
        }
        buf += `<li>${it.html}</li>`;
      }
      while (depth > 0) {
        buf += `</${tag}>`;
        depth--;
      }
      html.push(buf);
      continue;
    }

    if (!line.trim()) {
      flushParagraph(para);
      i++;
      continue;
    }

    para.push(line.trim());
    i++;
  }

  flushParagraph(para);
  return html.join("\n");
}

// ---------- assemble ----------

// Order: LEGGIMI first, then numbered chapters, then the reference pages.
const order = (f) => {
  if (/^LEGGIMI/.test(f)) return 0;
  const n = f.match(/^(\d+)/);
  if (n) return Number(n[1]);
  if (/^FILE-PRONTI/.test(f)) return 20;
  return 30;
};
const md = files.filter((f) => f.endsWith(".md")).sort((a, b) => order(a) - order(b));
const scripts = files.filter((f) => !f.endsWith(".md"));

const chapters = md.map((f) => {
  const text = readFileSync(join(src, f), "utf8");
  return { file: f, text, html: render(text) };
});

// Links between chapters are written as "01-android.md", which is right in a
// Markdown reader. Inside the single HTML file they must jump to the section
// instead of opening a file that is not there.
const known = new Set(md.map((f) => f.replace(/\.md$/, "")));
for (const chapter of chapters) {
  chapter.html = chapter.html.replace(/href="([\w.-]+)\.md"/g, (whole, name) =>
    known.has(name) ? `href="#${name}"` : whole,
  );
}

// Drop the first heading of each chapter: the nav already shows the title.
const body = chapters
  .map(({ file, html }) => `<section id="${file.replace(/\.md$/, "")}">${html}</section>`)
  .join("\n");

const nav = chapters
  .map(({ file, text }) => {
    const title = (text.match(/^#\s+(.*)$/m) || [, file])[1];
    return `<a href="#${file.replace(/\.md$/, "")}">${inline(title)}</a>`;
  })
  .join("\n");

const doc = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Tidy — come si creano i file installabili</title>
<style>
  :root {
    --ink: #14453f;
    --ink-soft: #41615c;
    --ink-faint: #6d8580;
    --paper: #f4f7f5;
    --surface: #ffffff;
    --line: #d9e3df;
    --reclaim: #e2502a;
    --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font: 16px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { display: grid; grid-template-columns: 270px minmax(0, 1fr); max-width: 1180px; margin: 0 auto; }
  nav {
    position: sticky; top: 0; align-self: start;
    height: 100vh; overflow-y: auto;
    padding: 34px 22px 34px 28px;
    border-right: 1px solid var(--line);
  }
  nav .brand { font-weight: 800; letter-spacing: -0.02em; font-size: 20px; margin-bottom: 4px; }
  nav .sub { font-size: 12.5px; color: var(--ink-faint); margin-bottom: 22px; }
  nav a {
    display: block; padding: 7px 0; color: var(--ink-soft);
    text-decoration: none; font-size: 14px; border-bottom: 1px solid transparent;
  }
  nav a:hover { color: var(--reclaim); }
  main { padding: 42px 44px 90px; min-width: 0; }
  section { padding-bottom: 18px; border-bottom: 1px solid var(--line); margin-bottom: 30px; }
  section:last-child { border-bottom: 0; }
  h1 { font-size: 30px; line-height: 1.2; letter-spacing: -0.03em; margin: 6px 0 18px; }
  h2 { font-size: 21px; letter-spacing: -0.02em; margin: 34px 0 12px; }
  h3 { font-size: 17px; margin: 26px 0 8px; }
  h4 { font-size: 15px; margin: 20px 0 6px; }
  p { margin: 0 0 12px; }
  a { color: var(--reclaim); }
  code {
    font-family: var(--mono); font-size: 0.88em;
    background: #e8efeb; padding: 1.5px 5px; border-radius: 4px;
  }
  pre {
    background: #10322d; color: #e8f1ee;
    padding: 15px 17px; border-radius: 9px; overflow-x: auto;
    font-size: 13px; line-height: 1.55; margin: 0 0 16px;
  }
  pre code { background: none; padding: 0; font-size: inherit; color: inherit; }
  table { width: 100%; border-collapse: collapse; margin: 0 0 18px; font-size: 14px; }
  th, td { text-align: left; padding: 9px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { background: #e9f0ec; font-weight: 600; }
  tbody tr:last-child td { border-bottom: 0; }
  blockquote {
    margin: 0 0 16px; padding: 12px 16px;
    background: #fdf0ea; border-left: 3px solid var(--reclaim); border-radius: 0 7px 7px 0;
  }
  blockquote p:last-child { margin-bottom: 0; }
  ul, ol { margin: 0 0 14px; padding-left: 22px; }
  li { margin-bottom: 6px; }
  hr { border: 0; border-top: 1px solid var(--line); margin: 26px 0; }
  @media (max-width: 820px) {
    .wrap { grid-template-columns: 1fr; }
    nav { position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--line); padding: 22px; }
    main { padding: 26px 20px 70px; }
    pre { font-size: 12px; }
  }
  @media print {
    nav { display: none; }
    .wrap { grid-template-columns: 1fr; }
    main { padding: 0; }
    pre { background: #f2f2f2; color: #111; }
  }
</style>
</head>
<body>
<div class="wrap">
  <nav>
    <div class="brand">Tidy</div>
    <div class="sub">Come si creano i file installabili</div>
    ${nav}
  </nav>
  <main>
${body}
  </main>
</div>
</body>
</html>
`;

// ---------- write ----------

// Only the staging folder belongs to this script; never remove the whole
// output directory, which may hold other files.
const stage = join(out, "tidy-guida-build");
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });

for (const f of files) writeFileSync(join(stage, f), readFileSync(join(src, f)));
writeFileSync(join(stage, "guida.html"), doc);
writeFileSync(
  join(stage, "APRI-QUESTO.txt"),
  [
    "Tidy — come si creano i file installabili",
    "",
    "Apri guida.html con un doppio clic: si legge nel browser, senza internet.",
    "Le stesse pagine sono anche in Markdown (.md), se preferisci leggerle in un editor.",
    "",
    "Ordine di lettura:",
    ...md.map((f, n) => `  ${n + 1}. ${f}`),
    "",
    "I digest SHA-256 in FILE-PRONTI.md sono quelli reali della release v2.0.2.",
    "Gli script verifica-checksum.* controllano un file scaricato.",
  ].join("\n"),
);

// zip it, cross-platform: on Windows use PowerShell, otherwise the zip command.
const zipPath = join(out, "tidy-guida-build.zip");
if (process.platform === "win32") {
  execFileSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Compress-Archive -Path '${stage}\\*' -DestinationPath '${zipPath}' -Force`,
    ],
    { stdio: "inherit" },
  );
} else {
  execFileSync("zip", ["-r", "-q", zipPath, "."], { cwd: stage, stdio: "inherit" });
}

console.log("zip:", zipPath);
console.log("files:", readdirSync(stage).join(", "));
