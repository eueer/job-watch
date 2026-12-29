// Renders every board in Brave and writes each as an editable artboard for the "Job Watch design" canvas.
// Usage: FONT_URL=/_blob/<id> node design/export.mjs   -> design/canvas/project/*.dc.html, design/shots/*.png
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import puppeteer from "puppeteer-core";

const FONT_URL = process.env.FONT_URL ?? "./Allo.woff2";
const popups = ["jobs", "best", "undo", "scoring", "empty", "first", "paused", "stopped", "setup"];
const title = { jobs: "Jobs found", best: "Best match, no key", undo: "After deleting a job", scoring: "Checking and scoring", empty: "Nothing new", first: "Before the first check", paused: "Paused", stopped: "Stopped", settings: "Settings", foundations: "Foundations", setup: "New install", naukri: "On a Naukri page" };
const list = ["light", "dark"].flatMap((theme) => [...popups, "settings", "foundations", ...(theme === "light" ? ["naukri"] : [])].map((board) => ({ board, theme, w: popups.includes(board) ? 400 : board === "settings" ? 960 : board === "naukri" ? 800 : 1000 }))); // Naukri itself has no dark theme

const type = { html: "text/html", js: "text/javascript", css: "text/css", woff2: "font/woff2" };
const server = http.createServer((q, r) => {
  const p = new URL(q.url, "http://x").pathname.slice(1);
  if (!p) return r.writeHead(200, { "content-type": "text/html" }).end('<!doctype html><html lang="en"><meta charset="utf-8"><link rel="stylesheet" href="gallery.css"><body><div id="root"></div><script type="module" src="gallery.js"></script>');
  if (!/^(gallery\.(js|css)|fonts\/Allo\.woff2)$/.test(p)) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": type[p.split(".").pop()] }).end(readFileSync(`design/out/${p}`));
}).listen(0, "127.0.0.1");
await new Promise((r) => server.on("listening", r));
const origin = `http://127.0.0.1:${server.address().port}/`;

// Runs in the page: copies the live DOM with each element's look written inline.
function snapshot() {
  const inherited = ["color", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-align", "white-space", "cursor", "font-variant-numeric", "overflow-wrap", "text-wrap-mode", "text-wrap-style", "list-style-type"];
  const own = ["display", "position", "top", "right", "bottom", "left", "z-index", "width", "height", "min-width", "min-height", "max-width", "max-height", "flex-grow", "flex-shrink", "flex-basis", "flex-direction", "flex-wrap", "align-items", "align-self", "justify-content", "justify-items", "row-gap", "column-gap", "grid-template-columns", "grid-row-start", "grid-column-start", "margin-top", "margin-right", "margin-bottom", "margin-left", "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "border-top-style", "border-right-style", "border-bottom-style", "border-left-style", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius", "background-color", "box-shadow", "opacity", "transform", "overflow-x", "overflow-y", "text-overflow", "box-sizing", "-webkit-line-clamp", "-webkit-box-orient", "resize", "outline-style", "isolation"];
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const hex = (c) => {
    ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return a === 0 ? "transparent" : a === 255 ? "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("") : `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
  };
  const frame = document.body.appendChild(document.createElement("iframe")), plain = {};
  frame.contentDocument.open(); frame.contentDocument.write("<!doctype html><body>"); frame.contentDocument.close();
  const defaults = (tag) => (plain[tag] ??= (() => { const e = frame.contentDocument.body.appendChild(frame.contentDocument.createElement(tag)); const s = frame.contentWindow.getComputedStyle(e), m = e.computedStyleMap(); return Object.fromEntries([...inherited, ...own].map((p) => [p, /^(width|height)$/.test(p) ? "auto" : String(m.get(p) ?? s.getPropertyValue(p))])); })());
  const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\{\{/g, "{ {");
  const ids = new Map(), id = (x) => ids.get(x) ?? ids.set(x, `f${ids.size + 1}`).get(x);
  const read = (el, pseudo) => {
    const s = getComputedStyle(el, pseudo), m = pseudo ? null : el.computedStyleMap(), out = {};
    for (const p of [...inherited, ...own]) {
      let v = String(m?.get(p) ?? s.getPropertyValue(p));
      if (v === "") v = s.getPropertyValue(p);
      out[p] = v.replace(/(oklch|oklab|color|rgba?|lab|lch|color-mix)\((?:[^()]|\([^()]*\))*\)/g, hex);
    }
    if (out["font-family"].includes("Allo")) out["font-family"] = "Allo, system-ui, sans-serif";
    return out;
  };
  const short = (o) => {
    const four = (name, keys) => { const v = keys.map((k) => o[k]); if (v.every((x) => x != null)) { keys.forEach((k) => delete o[k]); o[name] = v[1] === v[3] ? (v[0] === v[2] ? (v[0] === v[1] ? v[0] : `${v[0]} ${v[1]}`) : `${v[0]} ${v[1]} ${v[2]}`) : v.join(" "); } };
    const sides = ["top", "right", "bottom", "left"];
    four("padding", sides.map((x) => `padding-${x}`)); four("margin", sides.map((x) => `margin-${x}`));
    four("border-radius", ["top-left", "top-right", "bottom-right", "bottom-left"].map((x) => `border-${x}-radius`));
    for (const x of sides) { const [w, st, c] = ["width", "style", "color"].map((k) => o[`border-${x}-${k}`]); if (w && st) { for (const k of ["width", "style", "color"]) delete o[`border-${x}-${k}`]; o[`border-${x}`] = `${w} ${st} ${c ?? "currentcolor"}`; } else if (c) delete o[`border-${x}-color`]; }
    if (o["border-top"] && sides.every((x) => o[`border-${x}`] === o["border-top"])) { o.border = o["border-top"]; for (const x of sides) delete o[`border-${x}`]; }
    if (o["row-gap"] && o["row-gap"] === o["column-gap"]) { o.gap = o["row-gap"]; delete o["row-gap"]; delete o["column-gap"]; }
    return Object.entries(o).map(([k, v]) => `${k}: ${v}`).join("; ");
  };
  const diff = (now, parent, base, tag) => {
    const o = {};
    for (const p of inherited) if (now[p] !== parent[p] || (/^(button|input|textarea|h1|h2|h3|strong|label|ul)$/.test(tag) && now[p] !== base[p] )) o[p] = now[p];
    for (const p of own) if (now[p] !== base[p]) o[p] = now[p];
    for (const x of ["top", "right", "bottom", "left"]) {
      if (now[`border-${x}-width`] === "0px" || now[`border-${x}-style`] === "none") { for (const k of ["width", "style", "color"]) delete o[`border-${x}-${k}`]; if (base[`border-${x}-style`] !== "none") o[`border-${x}-width`] = "0px", o[`border-${x}-style`] = "none"; }
      else for (const k of ["width", "style", "color"]) o[`border-${x}-${k}`] = now[`border-${x}-${k}`];
    }
    if (now.position === "static") for (const k of ["top", "right", "bottom", "left"]) delete o[k];
    if (o.position === "sticky") { o.position = "relative"; delete o.bottom; }
    if (o["max-height"] && el0) delete o["max-height"];
    return o;
  };
  let el0 = true;
  const walk = (node, parent) => {
    if (node.nodeType === 3) return esc(node.textContent);
    if (node.nodeType !== 1) return "";
    const tag = node.tagName.toLowerCase(), s = getComputedStyle(node);
    if (s.opacity === "0" && s.display !== "none" && s.position !== "absolute" && node.offsetWidth) return `<span aria-hidden="true" style="display: block; flex: none; width: ${s.width}; height: ${s.height}"></span>`; // hidden but still holding its space
    if (s.display === "none" || s.opacity === "0" || /rect\(0(px)?,? 0/.test(s.clip) || ["select", "script"].includes(tag)) return "";
    if (tag === "svg") {
      const c = node.cloneNode(true); for (const e of c.querySelectorAll("mask, path[d='M2 2l20 20']")) e.remove(); for (const e of c.querySelectorAll("[mask]")) e.removeAttribute("mask"); for (const e of [c, ...c.querySelectorAll("*")]) { e.removeAttribute("class"); e.removeAttribute("style"); }
      if (!c.getAttribute("width")) { c.setAttribute("width", parseFloat(s.width)); c.setAttribute("height", parseFloat(s.height)); }
      c.setAttribute("style", `display: block; flex: none; color: ${hex(s.color)}`); return c.outerHTML;
    }
    const now = read(node), o = diff(now, parent, defaults(tag), tag); el0 = false;
    let attrs = "";
    for (const a of ["type", "aria-label", "placeholder", "rows", "aria-pressed", "role"]) if (node.hasAttribute(a) && !(a === "role" && node.getAttribute(a) !== "img")) attrs += ` ${a}="${esc(node.getAttribute(a))}"`;
    if (node.id && /^(input|textarea|button)$/.test(tag)) attrs += ` id="${id(node.id)}"`;
    if (tag === "label" && node.htmlFor) attrs += ` for="${id(node.htmlFor)}"`;
    if (tag === "input") return `<input${attrs} value="${esc(node.value)}" style="${short(o).replace(/"/g, "'")}">`;
    const spin = node.querySelector(":scope > input[role=spinbutton]"); // rolling digits: keep just the number
    let inner = spin ? esc(spin.value) : tag === "textarea" ? esc(node.value) : [...node.childNodes].map((n) => walk(n, now)).join("");
    for (const ps of ["::before", "::after"]) {
      const c = getComputedStyle(node, ps).content;
      if (tag === "textarea" || c === "none" || c === "normal") continue;
      const p = read(node, ps); if (p["background-color"] === "transparent" && c === '""' && p["border-top-width"] === "0px") continue;
      const text = `<span aria-hidden="true" style="${short(diff(p, now, defaults("span"), "span"))}">${esc(c.replace(/^"|"$/g, ""))}</span>`;
      inner = ps === "::before" ? text + inner : inner + text;
    }
    return `<${tag}${attrs} style="${short(o).replace(/"/g, "'")}">${inner}</${tag}>`;
  };
  const main = document.querySelector("#root > *"), box = main.getBoundingClientRect();
  const html = walk(main, defaults("body"));
  frame.remove();
  return { html, h: Math.ceil(box.height), bg: hex(getComputedStyle(document.body).backgroundColor) };
}

const page = (name, theme, w, h, bg, html) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${name}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
@font-face{font-family:"Allo";src:url("${FONT_URL}") format("woff2");font-weight:100 900}
body{margin:0;background:${bg}}
</style>
</helmet>
<div style="width: ${w}px; height: ${h}px; box-sizing: border-box; overflow: hidden; background: ${bg}; color-scheme: ${theme}; -webkit-font-smoothing: antialiased">${html}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;

mkdirSync("design/canvas/project", { recursive: true }); mkdirSync("design/shots", { recursive: true });
const launch = () => puppeteer.launch({ executablePath: process.env.BROWSER_PATH ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", headless: true });
const sizes = {};
// One browser each, because a tab in the background is throttled.
await Promise.all([0, 1, 2].map(async (n) => {
  const browser = await launch();
  const tab = await browser.newPage(); tab.on("pageerror", (e) => console.error("page error", e.message));
  await tab.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  for (const { board, theme, w } of list.filter((_, i) => i % 3 === n)) {
    const file = `${board === "jobs" && theme === "light" ? "Main" : `${board}-${theme}`}.dc.html`;
    await tab.setViewport({ width: w, height: 900, deviceScaleFactor: 2 });
    await tab.goto(`${origin}?board=${board}&theme=${theme}`); await tab.waitForSelector("#root > *");
    await tab.evaluate(() => document.fonts.ready); await new Promise((r) => setTimeout(r, 500));
    const s = await tab.evaluate(snapshot);
    await (await tab.$("#root > *")).screenshot({ path: `design/shots/${board}-${theme}.png` });
    writeFileSync(`design/canvas/project/${file}`, page(title[board], theme, w, s.h, s.bg, s.html));
    // The artboard on its own, to compare with the real thing.
    await tab.setContent(readFileSync(`design/canvas/project/${file}`, "utf8").replace(FONT_URL, `${origin}fonts/Allo.woff2`).replace(/<script[\s\S]*?<\/script>/g, ""));
    await tab.evaluate(() => document.fonts.ready); await new Promise((r) => setTimeout(r, 200));
    await tab.screenshot({ path: `design/shots/${board}-${theme}.canvas.png`, clip: { x: 0, y: 0, width: w, height: s.h } });
    sizes[file] = { board, theme, w, h: s.h };
  }
  await browser.close();
}));
server.close();

// Popups in two rows of four per theme, then settings beside foundations.
const boards = {}, order = [], notes = {};
let y = 0;
for (const theme of ["light", "dark"]) {
  const get = (b) => Object.entries(sizes).find(([, s]) => s.board === b && s.theme === theme);
  notes[`t-${theme}`] = { x: 0, y: y - 300, text: theme === "light" ? "Light" : "Dark", kind: "title1", maxW: 1840 };
  for (const row of [popups.slice(0, 4), popups.slice(4), ["foundations", "settings", ...(theme === "light" ? ["naukri"] : [])]]) {
    let x = 0, tall = 0;
    for (const b of row) { const [f, s] = get(b); boards[f] = { x, y, w: s.w, h: s.h, title: `${title[b]}${theme === "dark" ? ", dark" : ""}`, ...(popups.includes(b) && { radius: 16 }) }; order.push(f); x += s.w + 80; tall = Math.max(tall, s.h); }
    y += tall + 120;
  }
  y += 320;
}
order.sort((a, b) => (b === "Main.dc.html") - (a === "Main.dc.html"));
writeFileSync("design/canvas/project/canvas.json", JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: "2026-12-25T01:35:20Z" }, title: "Job Watch design", launch: { view: "canvas" }, pages: [], attachments: {}, boards, order, notes, noteOrder: Object.keys(notes), designSystems: [] }, null, 1));
console.log(Object.entries(sizes).map(([f, s]) => `${f} ${s.w}x${s.h}`).join("\n"));
