// Runs the brief's automatic gate (section 4.1) against dist/ in a real headless browser.
//
//   npm run build && npm run check
//
// For each data set in tests/fixtures it copies dist/, swaps in that site.json, serves it with a
// plain static server (no rewrites, like the judges) and checks, at 360x800, 768x1024 and 1440x900:
//   - the page opens, the company name and every project name are on the home page
//   - nothing from another data set is left on the page
//   - /#/projects/<id> shows the project's name and summary, for every project
//   - no uncaught JavaScript errors, no failed requests for build files
//   - no requests outside 127.0.0.1
//   - HTML and javascript: links in the data do nothing
//   - no horizontal page scroll, no "null"/"undefined" text
//
// Browser: Chrome/Edge/Chromium. Set BROWSER=/path/to/chrome if it is not found.

import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const fixtures = path.join(root, "tests", "fixtures");
const work = path.join(root, ".check");
const VIEWPORTS = [
  [360, 800],
  [768, 1024],
  [1440, 900],
];

const failures = [];
const fail = (msg) => {
  failures.push(msg);
  console.log(`  FAIL ${msg}`);
};

// ---------------------------------------------------------------- browser
function findBrowser() {
  const candidates = [
    process.env.BROWSER,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error("No Chrome/Edge found. Set BROWSER=/path/to/chrome.");
  return found;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "trysoup-check-"));
  const proc = spawn(findBrowser(), ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  let targets;
  for (let i = 0; i < 80 && !targets; i++) {
    await wait(250);
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    } catch {}
  }
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d.result ?? d.error);
      pending.delete(d.id);
    } else if (d.method) listeners.forEach((l) => l(d));
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      const i = ++id;
      pending.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
  const close = () => {
    ws.close();
    proc.kill();
  };
  return { send, evaluate, on: (fn) => listeners.push(fn), close };
}

// ---------------------------------------------------------------- server
function serve(dir) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(dir, url);
    if (!file.startsWith(dir)) return res.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) return res.writeHead(404).end("not found");
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r({ server, origin: `http://127.0.0.1:${server.address().port}` })));
}

// ---------------------------------------------------------------- checks
async function checkSet(browser, name, data, otherNames) {
  console.log(`\n== ${name} (${data.projects.length} projects)`);
  const dir = path.join(work, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.cpSync(dist, dir, { recursive: true });
  fs.copyFileSync(path.join(fixtures, `${name}.json`), path.join(dir, "site.json"));
  const { server, origin } = await serve(dir);

  const dataImages = new Set((data.projects ?? []).map((p) => p.image).filter(Boolean));
  const events = [];
  browser.on((e) => events.push(e));
  await browser.send("Page.enable");
  await browser.send("Network.enable");
  await browser.send("Runtime.enable");

  const problems = () => {
    const out = [];
    const urls = new Map();
    for (const e of events) {
      if (e.method === "Network.requestWillBeSent") {
        urls.set(e.params.requestId, e.params.request.url);
        const u = e.params.request.url;
        if (!u.startsWith(origin) && !u.startsWith("data:")) out.push(`request outside 127.0.0.1: ${u}`);
      }
      if (e.method === "Runtime.exceptionThrown") out.push(`uncaught error: ${e.params.exceptionDetails.exception?.description ?? e.params.exceptionDetails.text}`);
      if (e.method === "Network.responseReceived" && e.params.response.status >= 400) {
        const rel = e.params.response.url.slice(origin.length + 1);
        if (![...dataImages].some((img) => rel.endsWith(img))) out.push(`failed request for a build file: ${e.params.response.url}`);
      }
    }
    events.length = 0;
    return out;
  };

  const names = data.projects.map((p) => p.name).filter(Boolean);
  for (const [w, hgt] of VIEWPORTS) {
    await browser.send("Emulation.setDeviceMetricsOverride", { width: w, height: hgt, deviceScaleFactor: 1, mobile: w < 800 });
    await browser.send("Page.navigate", { url: `${origin}/` });
    await wait(1200);
    const r = await browser.evaluate(`(() => {
      const text = document.body.innerText;
      return {
        text,
        scroll: document.documentElement.scrollWidth - innerWidth,
        title: document.title,
        jsLinks: [...document.querySelectorAll('a[href]')].filter(a => !/^(https?:|mailto:|#)/.test(a.getAttribute('href'))).map(a => a.getAttribute('href')),
        html: [...document.querySelectorAll('main b, main i, main script, main img[onerror]')].length,
      };
    })()`);
    const tag = `${name} @${w}x${hgt} home`;
    if (!r.text.includes(data.company.name)) fail(`${tag}: company name missing`);
    for (const n of names) if (!r.text.includes(n.trim())) fail(`${tag}: project name missing: ${n.slice(0, 40)}`);
    for (const n of otherNames) if (r.text.includes(n)) fail(`${tag}: name from another data set left on the page: ${n}`);
    if (r.scroll > 0) fail(`${tag}: horizontal scroll of ${r.scroll}px`);
    if (/\b(undefined|null|NaN)\b/.test(r.text)) fail(`${tag}: the words null/undefined/NaN appear`);
    if (r.title.includes("XSS")) fail(`${tag}: injected script ran`);
    if (r.jsLinks.length) fail(`${tag}: non-http links: ${r.jsLinks.join(", ")}`);
    if (r.html) fail(`${tag}: HTML from the data was rendered as elements`);
    problems().forEach((p) => fail(`${tag}: ${p}`));
  }

  // Every project page, at the phone width (the hardest for layout).
  await browser.send("Emulation.setDeviceMetricsOverride", { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
  for (const p of data.projects) {
    await browser.send("Page.navigate", { url: `${origin}/#/projects/${encodeURIComponent(p.id)}` });
    await wait(500);
    const r = await browser.evaluate(`({ text: document.body.innerText, h1: document.querySelector("h1")?.innerText ?? "", scroll: document.documentElement.scrollWidth - innerWidth, title: document.title })`);
    const tag = `${name} /#/projects/${p.id}`;
    if (r.h1.trim() !== String(p.name).trim()) fail(`${tag}: page title is "${r.h1.slice(0, 40)}", not the project name`);
    if (typeof p.summary === "string" && p.summary.trim() && !r.text.includes(p.summary.trim())) fail(`${tag}: summary missing`);
    if (r.scroll > 0) fail(`${tag}: horizontal scroll of ${r.scroll}px`);
    if (/\b(undefined|null|NaN)\b/.test(r.text)) fail(`${tag}: the words null/undefined/NaN appear`);
    if (r.title.includes("XSS")) fail(`${tag}: injected script ran`);
    problems().forEach((e) => fail(`${tag}: ${e}`));
  }
  server.close();
  console.log(`  checked home at ${VIEWPORTS.length} widths and ${data.projects.length} project pages`);
}

// ---------------------------------------------------------------- size limits
function sizeCheck() {
  let total = 0;
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : (total += fs.statSync(path.join(d, e.name)).size)));
  walk(dist);
  console.log(`dist size: ${(total / 1024).toFixed(0)} KB (limit 15 MB)`);
  if (total > 15 * 1024 * 1024) fail("dist is larger than 15 MB");
}

// ---------------------------------------------------------------- run
if (!fs.existsSync(path.join(dist, "index.html"))) {
  console.error("Run `npm run build` first.");
  process.exit(1);
}
sizeCheck();
const sets = fs.readdirSync(fixtures).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
const all = Object.fromEntries(sets.map((s) => [s, JSON.parse(fs.readFileSync(path.join(fixtures, `${s}.json`), "utf8"))]));
const browser = await launch();
try {
  for (const s of sets) {
    const others = sets.filter((o) => o !== s).flatMap((o) => all[o].projects.map((p) => p.name)).filter((n) => n && n.length > 6 && !all[s].projects.some((p) => p.name === n));
    await checkSet(browser, s, all[s], others);
  }
} finally {
  browser.close();
}
console.log(failures.length ? `\n${failures.length} problem(s) found.` : "\nAll gate checks passed.");
process.exit(failures.length ? 1 : 0);
