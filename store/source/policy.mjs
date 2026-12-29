// Makes privacy-policy.html from privacy-policy.md, so the two always match. Usage, from job-watch/: node store/source/policy.mjs
import { readFileSync, writeFileSync } from "node:fs";
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const line = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>').replace(/^\[(ADD [^\]]+)\]$/, "<mark>[$1]</mark>");
const body = readFileSync("store/privacy-policy.md", "utf8").trim().split(/\n{2,}/).map((b) =>
  b.startsWith("## ") ? `<h2>${line(b.slice(3))}</h2>` : b.startsWith("# ") ? `<h1>${line(b.slice(2))}</h1>`
  : b.startsWith("- ") ? `<ul>\n${b.split("\n").map((l) => `<li>${line(l.slice(2))}</li>`).join("\n")}\n</ul>` : `<p>${line(b)}</p>`).join("\n");
writeFileSync("store/privacy-policy.html", `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Job Watch privacy policy</title>
<style>
:root { color-scheme: light dark; --text: #161617; --soft: #535253; --page: #fcfcfc; --link: #0f5c4a; }
@media (prefers-color-scheme: dark) { :root { --text: #ebebeb; --soft: #b5b4b5; --page: #0e0f0e; --link: #7fd0b8; } }
body { max-width: 42rem; margin: 0 auto; padding: 3rem 1.25rem 5rem; background: var(--page); color: var(--text); font: 1rem/1.6 system-ui, sans-serif; }
h1 { margin: 0; font-size: 2rem; font-weight: 600; line-height: 1.2; letter-spacing: -.02em; }
h1 + p { margin-top: .5rem; color: var(--soft); }
h2 { margin: 2.5rem 0 .5rem; font-size: 1.2rem; font-weight: 600; line-height: 1.3; }
p, ul { margin: .75rem 0; } ul { padding-left: 1.25rem; } li { margin: .4rem 0; }
a { color: var(--link); } mark { padding: .15em .35em; border-radius: 4px; }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`);
