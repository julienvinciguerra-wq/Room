// Real browser check for the built app when served from file://, which is how
// the Android WebView and Electron load it. Drives Edge headless through the
// DevTools protocol: clicks the gate button, waits for the report, and reads
// console errors, fonts and the visible text.
//
// Usage: node scripts/verify-file-protocol.mjs [dist]

import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const dist = resolve(process.argv[2] || "dist");
const EDGE = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];

const browser = EDGE.find((p) => existsSync(p));
if (!browser) {
  console.error("No Edge/Chrome found");
  process.exit(1);
}

const userDir = mkdtempSync(join(tmpdir(), "tidy-verify-"));
const port = 9400 + Math.floor(Math.random() * 400);

const child = spawn(browser, [
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--remote-debugging-port=" + port,
  "--user-data-dir=" + userDir,
  "--window-size=1440,900",
  "about:blank",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(path) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`);
  return res.json();
}

let ws;
let id = 0;
const pending = new Map();
const consoleErrors = [];

function send(method, params = {}) {
  return new Promise((res, rej) => {
    const msgId = ++id;
    pending.set(msgId, { res, rej });
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
}

function evaluate(expression) {
  return send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }).then(
    (r) => r.result?.result?.value,
  );
}

try {
  let targets = [];
  for (let i = 0; i < 60; i++) {
    try {
      targets = await json("/json/list");
      if (targets.some((t) => t.type === "page")) break;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  const page = targets.find((t) => t.type === "page");
  if (!page) throw new Error("browser did not start");

  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      consoleErrors.push(msg.params.exceptionDetails.text + " " +
        (msg.params.exceptionDetails.exception?.description || ""));
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description).join(" "));
    }
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
      consoleErrors.push(msg.params.entry.text);
    }
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");

  const url = "file:///" + dist.replace(/\\/g, "/") + "/index.html";
  await send("Page.navigate", { url });
  await sleep(1800);

  const gate = await evaluate(`(() => {
    const gate = document.querySelector(".gate");
    const btn = [...document.querySelectorAll("button")]
      .find(b => /Analizza questo dispositivo/i.test(b.textContent));
    const inert = gate ? gate.closest("[inert]") !== null : null;
    const blur = document.querySelector(".content") ? getComputedStyle(document.querySelector(".content")).filter : null;
    return {
      rootLen: document.getElementById("root").innerHTML.length,
      gateVisible: !!gate,
      button: !!btn,
      buttonText: btn ? btn.textContent.trim() : "",
      otherClickable: [...document.querySelectorAll("button,a,input")].filter(el => {
        const cs = getComputedStyle(el);
        return cs.pointerEvents !== "none" && !el.closest(".gate") && !el.closest("[inert]") && !el.disabled;
      }).length,
      contentBlur: blur,
      gateInert: inert,
      fonts: [...document.fonts].map(f => f.family + ":" + f.status),
      errors: window.__probeErrors || [],
    };
  })()`);

  if (!gate.button) throw new Error("gate button not found");

  await evaluate(`(() => {
    const btn = [...document.querySelectorAll("button")]
      .find(b => /Analizza questo dispositivo/i.test(b.textContent));
    btn.click();
    return true;
  })()`);

  let report = null;
  for (let i = 0; i < 40; i++) {
    await sleep(300);
    report = await evaluate(`(() => {
      const gate = document.querySelector(".gate");
      return {
        gateGone: !gate,
        heading: document.querySelector("h1")?.textContent?.trim() || "",
        hash: location.hash,
        rootLen: document.getElementById("root").innerHTML.length,
      };
    })()`);
    if (report.gateGone) break;
  }
  await sleep(1200);

  const after = await evaluate(`(() => ({
    gateGone: !document.querySelector(".gate"),
    headings: [...document.querySelectorAll("h1,h2")].slice(0,8).map(h => h.textContent.trim()),
    nav: [...document.querySelectorAll(".nav-item")].map(b => b.textContent.trim()),
    bodyText: document.body.innerText.slice(0, 900),
    report: !!localStorage.getItem("tidy.report.v1"),
  }))()`);

  const shot = await send("Page.captureScreenshot", { format: "png" });
  const shotPath = process.env.SHOT;
  if (shotPath) writeFileSync(shotPath, Buffer.from(shot.result.data, "base64"));

  console.log(JSON.stringify({ gate, report, after, consoleErrors }, null, 2));
  // Fail loudly: a white app still "loads", so the assertions are the check.
  const opened = gate.gateVisible && gate.button && gate.otherClickable === 0;
  const analysed = after.gateGone && after.report && report.rootLen > 5000;
  if (!opened || !analysed || consoleErrors.length > 0) {
    console.error("VERIFY FAILED: opened=" + opened + " analysed=" + analysed +
      " consoleErrors=" + consoleErrors.length);
    process.exitCode = 1;
  } else {
    console.log("OK: gate closed, analysis ran, no console errors from file://");
  }
} catch (err) {
  console.error("VERIFY FAILED:", err.message);
  console.error(consoleErrors);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch { /* ignore */ }
  child.kill();
}
