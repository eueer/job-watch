import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

rmSync("extension", { recursive: true, force: true });
mkdirSync("extension");
cpSync("static", "extension", { recursive: true });
const common = { bundle: true, format: "esm", target: "chrome120", platform: "browser", legalComments: "none", minify: true, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, external: ["./fonts/*"], logLevel: "error" };
await build({ ...common, entryPoints: ["src/background.js"], outdir: "extension", minify: false });
await build({ ...common, format: "iife", entryPoints: ["src/naukri-page.js"], outdir: "extension" });
await build({ ...common, entryPoints: ["src/popup.tsx", "src/options.tsx"], outdir: "extension", external: ["./fonts/*", "./resume.js"] });
// The PDF reader is large, so it loads only when someone uploads a resume.
await build({ ...common, entryPoints: ["src/resume.js"], outdir: "extension" });
cpSync("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", "extension/pdf.worker.js");
cpSync("node_modules/pdfjs-dist/LICENSE", "extension/pdfjs-LICENSE.txt");
// The same screens with sample data, for the design canvas (npm run design).
await build({ ...common, entryPoints: ["design/gallery.tsx"], outdir: "design/out" });
mkdirSync("design/out/fonts", { recursive: true });
cpSync("static/fonts", "design/out/fonts", { recursive: true });

// Icon: a green tile with a watch ring and a bright dot. Drawn here so no image tools are needed.
function icon(size) {
  const S = 4, raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < S * S; i++) {
      const u = (x + ((i % S) + 0.5) / S) / size - 0.5, v = (y + (Math.floor(i / S) + 0.5) / S) / size - 0.5;
      const q = [Math.max(Math.abs(u) - 0.26, 0), Math.max(Math.abs(v) - 0.26, 0)];
      if (Math.hypot(...q) > 0.22) continue;
      const ring = Math.abs(Math.hypot(u, v) - 0.26) < 0.045, dot = Math.hypot(u - 0.184, v + 0.184);
      const c = dot < 0.1 ? [255, 196, 87] : dot < 0.145 ? [15, 92, 74] : ring || Math.hypot(u, v) < 0.07 ? [255, 255, 255] : [15, 92, 74];
      c.forEach((n, k) => (sum[k] += n)); sum[3]++;
    }
    const o = y * (size * 4 + 1) + 1 + x * 4;
    if (sum[3]) { for (let k = 0; k < 3; k++) raw[o + k] = sum[k] / sum[3]; raw[o + 3] = (255 * sum[3]) / (S * S); }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(size); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
for (const s of [16, 48, 128]) writeFileSync(`extension/icon${s}.png`, icon(s));
console.log("Built ./extension");
