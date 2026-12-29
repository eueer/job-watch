// Makes the store icon and screenshots. Usage, from job-watch/: npm run build && node store/source/images.mjs
import { build } from "esbuild";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import puppeteer from "puppeteer-core";

const out = mkdtempSync(join(tmpdir(), "jobwatch-store-"));
await build({ entryPoints: ["store/source/images.tsx"], outdir: out, bundle: true, format: "esm", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, external: ["./fonts/*"], logLevel: "error" });
cpSync("static/fonts", join(out, "fonts"), { recursive: true });
const type = { js: "text/javascript", css: "text/css", woff2: "font/woff2" };
const server = http.createServer((q, r) => {
  const p = new URL(q.url, "http://x").pathname.slice(1);
  if (!p) return r.writeHead(200, { "content-type": "text/html" }).end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="images.css"><body><div id="root"></div><script type="module" src="images.js"></script>');
  if (!/^(images\.(js|css)|fonts\/Allo\.woff2)$/.test(p)) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": type[p.split(".").pop()] }).end(readFileSync(join(out, p)));
}).listen(0, "127.0.0.1");
await new Promise((r) => server.on("listening", r));
const browser = await puppeteer.launch({ executablePath: process.env.BROWSER_PATH ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", headless: true });
const tab = await browser.newPage(); tab.on("pageerror", (e) => console.error("page error", e.message));
await tab.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await tab.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
for (const [i, shot] of ["popup", "naukri", "settings", "linkedin"].entries()) {
  await tab.goto(`http://127.0.0.1:${server.address().port}/?shot=${shot}`); await tab.waitForSelector("#root > *");
  await tab.evaluate(() => document.fonts.ready); await new Promise((r) => setTimeout(r, 500));
  if (shot === "linkedin") await tab.evaluate(() => { const g = document.querySelector("#notice").closest(".group"); scrollTo(0, g.offsetTop); });
  await tab.screenshot({ path: `store/images/screenshot-${i + 1}-${shot}.png` });
}
// The store wants 96px of artwork inside 128px, so draw the same icon smaller and centre it.
const icon = new Function("Buffer", "crc32", "deflateSync", `${readFileSync("scripts/build.mjs", "utf8").match(/function icon\(size\) \{[\s\S]*?\n\}/)[0]}; return icon;`)(Buffer, crc32, deflateSync);
await tab.setViewport({ width: 128, height: 128, deviceScaleFactor: 1 });
await tab.setContent(`<body style="margin:0;background:none"><img style="display:block;margin:14px" src="data:image/png;base64,${icon(100).toString("base64")}">`);
writeFileSync("store/images/store-icon-128.png", await tab.screenshot({ omitBackground: true }));
await browser.close(); server.close(); rmSync(out, { recursive: true });
