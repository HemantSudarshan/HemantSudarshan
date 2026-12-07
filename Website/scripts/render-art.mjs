// Renders the painted SVG art to WebP images in public/art/.
//
// The art is drawn in code (src/components/art, plus the pine and card skies), but SVG
// turbulence/displacement filters are expensive to paint, so the site ships pre-rendered
// images instead. Re-run this after changing any art component:
//
//   npm run dev                       (serves /art-preview, a development-only page)
//   node scripts/render-art.mjs       (defaults to http://localhost:3000/art-preview)
//
// Uses Google Chrome over the DevTools protocol (Node 18+ has fetch and WebSocket).
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const url = process.argv[2] ?? "http://localhost:3000/art-preview";
const quality = Number(process.argv[3] ?? 82);
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "art");
const CHROME =
  process.env.CHROME_PATH ??
  (process.platform === "win32"
    ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
    : process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : "google-chrome");

const port = 9500 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), "render-art-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cdpTarget() {
  for (let i = 0; i < 80; i++) {
    try {
      return await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    } catch {
      await sleep(250);
    }
  }
  throw new Error("Chrome DevTools endpoint did not come up");
}

const ws = new WebSocket((await cdpTarget()).webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0;
const pending = new Map();
const events = [];
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  } else if (msg.method) events.forEach((fn) => fn(msg));
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 2700, height: 1800, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
const loaded = new Promise((r) => events.push((m) => m.method === "Page.loadEventFired" && r()));
await send("Page.navigate", { url });
await loaded;
await sleep(3000); // let React hydrate before touching the DOM

const items = await evaluate(`(() => {
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  document.querySelector('main').style.background = 'transparent';
  return [...document.querySelectorAll('[data-art]')].map((el) => ({
    name: el.dataset.art, w: +el.dataset.w, h: +el.dataset.h, svgOnly: !!el.dataset.svgOnly,
  }));
})()`);
if (!items?.length) throw new Error(`No [data-art] blocks found at ${url}. Is the dev server running?`);
await sleep(800);

mkdirSync(outDir, { recursive: true });
for (const item of items) {
  if (item.svgOnly) {
    // Keep only the bare SVG, stripped of the page's positioning, masks and motion styles.
    // Done right before capture (and checked) so a late React render cannot undo it.
    for (let attempt = 0; attempt < 5; attempt++) {
      const ok = await evaluate(`(async () => {
        const el = document.querySelector('[data-art="${item.name}"]');
        if (el.dataset.isolated !== '1') {
          const svg = el.querySelector('svg').cloneNode(true);
          svg.removeAttribute('class');
          svg.removeAttribute('style');
          svg.setAttribute('width', el.dataset.w);
          svg.setAttribute('height', el.dataset.h);
          svg.style.display = 'block';
          el.replaceChildren(svg);
          el.dataset.isolated = '1';
        }
        await new Promise((r) => setTimeout(r, 400));
        const s = el.firstElementChild;
        return el.children.length === 1 && s.tagName.toLowerCase() === 'svg' && Math.round(s.getBoundingClientRect().width) === +el.dataset.w;
      })()`);
      if (ok) break;
      await evaluate(`delete document.querySelector('[data-art="${item.name}"]').dataset.isolated`);
    }
  }
  const rect = await evaluate(`(() => { const r = document.querySelector('[data-art="${item.name}"]').getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY }; })()`);
  const { data } = await send("Page.captureScreenshot", {
    format: "webp",
    quality,
    captureBeyondViewport: true,
    clip: { x: rect.x, y: rect.y, width: item.w, height: item.h, scale: 1 },
  });
  const file = join(outDir, `${item.name}.webp`);
  writeFileSync(file, Buffer.from(data, "base64"));
  console.log(`${item.name}.webp  ${item.w}x${item.h}  ${Math.round(Buffer.from(data, "base64").length / 1024)} KB`);
}

ws.close();
chrome.kill();
process.exit(0);
