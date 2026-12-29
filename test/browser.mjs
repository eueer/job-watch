// End-to-end test in a throwaway Brave profile. LinkedIn and Claude are local stand-ins; nothing leaves this Mac.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import https from "node:https";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import puppeteer from "puppeteer-core";
import { S as PERSON } from "./person.mjs";

const part = process.argv[2] ?? "scoring"; // "scoring", "limits" or "naukri"
const dir = mkdtempSync(join(tmpdir(), "jobwatch-"));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", `${dir}/k.pem`, "-out", `${dir}/c.pem`, "-days", "2", "-subj", "/CN=localhost"], { stdio: "ignore" });

const POSTS = {
  4500000001: ["Product Designer", "Acme", "Jaipur (Hybrid)"],
  4500000002: ["UX Designer", "Beta", "Mumbai (On-site)"],
  4500000003: ["Product Designer II", "Gamma SaaS", "Bengaluru (Remote)"],
  4500000004: ["Staff Product Designer", "Delta", "Jaipur (On-site)"],
  4500000006: ["Data Architect", "Oak Tree Software", "Bengaluru (Hybrid)"],
  4500000005: ["UI/UX Designer", "Epsilon", "Mumbai (Hybrid)"],
};
const NAUKRI = [
  ["281226000001", "Product Designer", "2-5 Yrs", "Jaipur", "B2B retail mobile app", "Figma", "Prototyping", "Usability Testing"],
  ["220424001506", "UI/UX Designer", "3-6 Yrs", "Noida", "Design work", "Figma"],
  ["281226000003", "Junior Architect Designer", "1-3 Yrs", "Mumbai", "Buildings", "AutoCAD"],
  ["281226000006", "Ux And Ui Designer", "1-3 Yrs", "Remote", "UI / UX Design InternshipCompensation: 4 LPA", "UX"],
  ["281226000004", "UI/UX Designer Intern", "0-1 Yrs", "Jaipur", "Learn", "Figma"],
  ["281226000005", "Head of Design", "12-18 Yrs", "Delhi", "Lead"],
];
let listed = [4500000001, 4500000002], layout = "classic", mode = "ok", claudeMode = "ok";
const claudeCalls = [], hits = [];

const card = (id) => {
  const [t, c, l] = POSTS[id] ?? ["Product Designer", "Bulk " + id, "Jaipur"];
  if (layout === "classic") return `<li data-occludable-job-id="${id}"><div data-job-id="${id}"><a class="job-card-list__title--link" href="/jobs/view/${id}/?x=1"><span aria-hidden="true">${t}</span><span class="visually-hidden">${t} with verification</span></a><div class="artdeco-entity-lockup__subtitle">${c}</div><div class="artdeco-entity-lockup__caption">${l}</div><ul><li>Promoted</li><li>8 minutes ago</li></ul></div></li>`;
  if (layout === "componentkey") return `<div role="button" componentkey="job-card-component-ref-${id}"><div componentkey="job-card-component-ref-${id}"><p style="display:inline"><span class="x">${t} (Verified job)</span><span aria-hidden="true">${t}</span></p><p style="display:inline">${c}</p><p style="display:inline">${l}</p><button aria-label="Dismiss ${t} job"></button><p style="display:inline">Actively reviewing applicants</p><p style="display:inline"><span>Posted 12 minutes ago</span><span aria-hidden="true">12 minutes ago</span></p><p> · </p><p>Be an early applicant</p></div></div>`;
  return `<li><a href="/jobs/search-results/?currentJobId=${id}&f_TPR=r86400"><div>${t}</div><div>${c}</div><div>${l}</div></a></li>`;
};
const server = https.createServer({ key: readFileSync(`${dir}/k.pem`), cert: readFileSync(`${dir}/c.pem`) }, (req, res) => {
  const url = new URL(req.url, `https://${req.headers.host}`);
  if (url.pathname.startsWith("/v1/messages")) {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => {
      claudeCalls.push({ headers: req.headers, body: JSON.parse(body || "{}") });
      if (claudeMode === "badkey") return res.writeHead(401, { "content-type": "application/json" }).end('{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}');
      const out = claudeMode === "roles" ? { roles: ["UX designer", "Product designer"], title_words: ["ux", "designer"], skills: ["figma"], years: 3 } : { experience: 9, skills: 9, industry: 8, location: 10, min_years: /Staff/.test(body) ? 8 : 2, reason: "B2B retail role at your level", gap: "" };
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(out) }], usage: { input_tokens: 1, output_tokens: 1 } }));
    });
    return;
  }
  const html = (body, title = "Jobs | LinkedIn", status = 200) => res.writeHead(status, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><title>${title}</title><body>${body}`);
  if (req.headers.host.startsWith("www.naukri.com")) {
    hits.push(url.pathname + url.search);
    if (url.pathname.startsWith("/ux-designer") && url.searchParams.get("jobAge") === "1") return html(`<div class="styles_no-result-container__x">No results found</div>`, "Naukri");
    const cards = (/\d$/.test(url.pathname) ? NAUKRI.slice(0, 2).map((c, i) => ["28122600900" + i, "UX Lead " + i, ...c.slice(2)]) : NAUKRI).map(([id, t, exp, loc, desc, ...tags]) => `<div class="srp-jobtuple-wrapper" data-job-id="${id}"><div class="cust-job-tuple"><h2><a class="title" href="/job-listings-${id}">${t}</a></h2><a class="comp-name">Acme</a><span class="expwdth">${exp}</span><span class="locWdth">${loc}</span><span class="job-desc">${desc}</span><ul>${tags.map((x) => `<li class="tag-li">${x}</li>`).join("")}</ul></div></div>`).join("");
    // Filters as React leaves them on the element, and jobs that arrive late.
    return html(`${url.searchParams.get("jobAge") === "3" ? "<div data-filter-id=\"none\">Work mode</div>" : `<div data-filter-id="glbl_RoleCat">Architecture</div>`}<main id="m"></main><script>
      document.querySelector("[data-filter-id]").__reactFiber$x = { memoizedProps: {}, return: { memoizedProps: { clusters: { glbl_RoleCat: [{ id: "1070", label: "Architecture & Interior Design", count: 42 }, { id: "1071", label: "UI / UX", count: 2 }] } } } };
      setTimeout(() => { document.getElementById("m").innerHTML = ${JSON.stringify(cards).replace(/</g, "\\u003c")} }, 500)</script>`, "Naukri");
  }
  if (!url.pathname.startsWith("/jobs/")) return res.writeHead(404).end();
  hits.push(url.pathname + url.search);
  if (mode === "blocked") return html("Too many requests", "Error", 429);
  if (mode === "signedout") return html(`<a href="/login?trk=public_jobs_nav-header-signin">Sign in</a><main>${listed.map(card).join("")}</main>`);
  const id = url.pathname.match(/view\/(\d+)/)?.[1];
  if (id) {
    const [t, c, l] = POSTS[id] ?? ["Product Designer", "Bulk " + id, "Jaipur"];
    const years = /Staff/.test(t) ? "8+" : "2-4";
    return html(`<main><h1>${t}</h1><p>${c} · ${l}</p><h2>About the job</h2><p>${years} years of experience in product design. B2B retail. Figma, design systems, usability testing, prototyping. ${"Work with the team on real problems. ".repeat(8)}</p><h2>Similar jobs</h2><p>Ignore me</p></main>`, `${t} | ${c} | LinkedIn`);
  }
  // Cards arrive late, as they do on the real page.
  html(`<main id="m"></main><script>setTimeout(()=>{document.getElementById("m").innerHTML=${JSON.stringify(listed.map(card).join("")).replace(/</g, "\\u003c")}},1200)</script>`);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browser = await puppeteer.launch({
  executablePath: process.env.BROWSER_PATH ?? "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  headless: true,
  userDataDir: `${dir}/profile`,
  enableExtensions: [resolve("extension")],
  args: [`--host-resolver-rules=MAP * 127.0.0.1:${port}`, "--ignore-certificate-errors", "--no-first-run"],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
try {
  const target = await browser.waitForTarget((t) => t.type() === "service_worker" && t.url().endsWith("/background.js"), { timeout: 20000 });
  const id = new URL(target.url()).host;
  const ui = await browser.newPage();
  await ui.goto(`chrome-extension://${id}/popup.html?tab`);
  const store = () => ui.evaluate(() => chrome.storage.local.get());
  const send = (m) => ui.evaluate((x) => chrome.runtime.sendMessage(x), m);
  const alerts = () => ui.evaluate(() => chrome.notifications.getAll()).then(Object.keys);
  // Hours are opened up so the test passes at any time of day.
  const settings = (s) => ui.evaluate((x) => chrome.storage.local.set({ settings: x }), { ...PERSON, startHour: 0, endHour: 24, ...s });
  const check = async () => {
    await ui.evaluate(async () => { const { state } = await chrome.storage.local.get("state"); await chrome.storage.local.set({ state: { ...state, lastCheck: 0 } }); });
    const r = await send({ type: "checkNow" });
    assert.ok(!r.error, r.error);
    await sleep(700);
    for (let i = 0; i < 120 && (await store()).state.checking; i++) await sleep(500);
    return store();
  };
  const step = (s) => console.log(`ok  [${part}] ${s}`);

  if (part === "naukri") {
  // A new install: nothing is watched until the person says what they want.
  assert.equal(await ui.$eval("#status", (e) => e.textContent), "Welcome to Job Watch");
  assert.equal(await ui.evaluate(() => chrome.alarms.get("check").then((a) => a ?? null)), null); step("a new install waits for a role");
  const opt = await browser.newPage(); await opt.goto(`chrome-extension://${id}/options.html`); await sleep(500);
  const box = await opt.evaluateHandle(() => [...document.querySelectorAll("label")].find((l) => l.textContent === "Role or resume").control);
  await box.asElement().type("UI UX designer with 3 years of experience in Figma, wireframing and usability testing");
  await opt.click("#suggest"); await sleep(700);
  if (process.env.SHOTS) await opt.screenshot({ path: `${process.env.SHOTS}/options.png`, fullPage: true });
  await opt.click("#save"); await sleep(600);
  const saved = (await store()).settings;
  assert.ok(saved.roles.startsWith("UI UX designer"), saved.roles); assert.equal(saved.years, 3); assert.ok(/designer/.test(saved.rolesInclude)); assert.equal(claudeCalls.length, 0);
  await opt.close(); step("a typed role becomes searches, with no LinkedIn link needed");

  // A resume as a real PDF and a real Word file.
  const resume = `<h1>Asha Rao</h1><p>Data analyst, Bengaluru</p><h2>Work Experience</h2><p>Senior Analyst, Northwind Retail</p><p>Mar 2022 – Dec 2024</p><ul><li>Built Power BI dashboards for store sales</li></ul><h2>Education</h2><p>B.Sc Statistics, 2016 - 2019</p><h2>Skills</h2><p>Python, SQL, Tableau, Excel</p>`;
  const paper = await browser.newPage(); await paper.setContent(resume); writeFileSync(`${dir}/r.pdf`, await paper.pdf({ format: "A4" })); 
  await paper.setContent("<div style='width:200px;height:200px;background:#0f5c4a'></div>"); writeFileSync(`${dir}/scan.pdf`, await paper.pdf({ format: "A4", printBackground: true })); await paper.close();
  writeFileSync(`${dir}/r.html`, `<meta charset="utf-8">${resume}`); execFileSync("textutil", ["-convert", "docx", `${dir}/r.html`, "-output", `${dir}/r.docx`]);
  writeFileSync(`${dir}/r.doc`, "old"); writeFileSync(`${dir}/broken.pdf`, "%PDF-1.4 nothing here"); writeFileSync(`${dir}/broken.docx`, "not a zip, just some words in a file");
  const kept = (await store()).settings;
  for (const type of ["pdf", "docx"]) {
    const up = await browser.newPage(); const outside = []; up.on("pageerror", (e) => assert.fail(e.message)); up.on("request", (q) => { if (!/^(chrome-extension|blob|data):/.test(q.url())) outside.push(q.url()); });
    await up.goto(`chrome-extension://${id}/options.html`); await sleep(500);
    const says = async (file) => { await (await up.$("#resume")).uploadFile(`${dir}/${file}`); await up.waitForFunction(() => document.querySelector("#read").textContent, { timeout: 15000 }); return up.$eval("#read", (e) => e.textContent); };
    assert.match(await says(`r.${type}`), /^Found 3 roles, \d+ skills, 2 years of experience\. Check them below, then save\.$/);
    if (process.env.SHOTS) await up.screenshot({ path: `${process.env.SHOTS}/upload-${type}.png` });
    assert.deepEqual((await store()).settings, kept); // nothing is saved until the person saves
    await up.click("#save"); await sleep(600);
    const now = (await store()).settings;
    assert.equal(now.years, 2); assert.ok(now.roles.startsWith("Data analyst"), now.roles); assert.match(now.profile, /Northwind Retail\nMar 2022/); assert.match(now.skills, /^python, sql, tableau, excel/); assert.match(now.skills, /power bi/);
    assert.match(await says("r.doc"), /Older \.doc/); assert.match(await says("broken.pdf"), /Couldn't read this PDF/); assert.match(await says("broken.docx"), /Couldn't read this Word file/); assert.match(await says("scan.pdf"), /may be a scan/);
    assert.deepEqual((await store()).settings, now); assert.deepEqual(outside, []); await up.close();
    await ui.evaluate((s) => chrome.storage.local.set({ settings: s }), kept);
  }
  assert.equal(claudeCalls.length, 0); step("a PDF or Word resume fills in roles, skills and years, and nothing leaves the browser");

  await ui.reload(); await sleep(500);
  const labels = await ui.$$eval("#naukri button", (b) => b.map((x) => x.textContent)); assert.ok(labels.includes("Product designer"));
  await ui.click("#naukri button"); await sleep(2500);
  const page = (await browser.pages()).find((p) => p.url().startsWith("https://www.naukri.com/")); assert.ok(page);
  assert.equal(page.url(), "https://www.naukri.com/ui-ux-designer-jobs?jobAge=7&glbl_qcrc=1071&experience=3");
  const seen = () => page.$$eval("[data-job-id]", (c) => c.map((x) => [x.querySelector(".title").textContent, getComputedStyle(x).display !== "none", x.querySelector(".jw-ring")?.getAttribute("aria-label"), x.querySelector(".jw-fit").textContent]));
  let cards = await seen();
  assert.deepEqual(cards.map((c) => c[1]), [true, true, false, false, false, false]); assert.match(cards[1][3], /First listed Apr 2024/);
  assert.match(await page.$eval(".jw-bar", (e) => e.textContent), /2 of 6 jobs on this page fit you/);
  step(`popup opens the narrowed search; poor fits, architects and interns are hidden (${cards[0][2]})`);
  await page.evaluate(() => [...document.querySelectorAll(".jw-bar button")].find((b) => /Show 4 hidden/.test(b.textContent)).click()); await sleep(400);
  assert.ok((await seen()).every((c) => c[1])); step("hidden jobs can be shown");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/naukri.png` });

  await page.goto("https://www.naukri.com/product-designer-jobs?jobAge=1"); await sleep(1800);
  assert.match(await page.$eval(".jw-bar", (e) => e.textContent), /Show only UI \/ UX/);
  await page.evaluate(() => document.querySelector(".jw-bar .jw-main").click()); await sleep(1800);
  assert.ok(page.url().includes("glbl_qcrc=1071")); assert.equal((await store()).naukriGroups["product-designer"], "1071"); step("a mixed search can be narrowed in one click, and the group is remembered");

  const bare = await browser.newPage(); await bare.goto("https://www.naukri.com/product-designer-jobs?jobAge=3"); await sleep(1500);
  assert.match(await bare.$eval(".jw-bar", (e) => e.textContent), /Show only UI \/ UX/); await bare.close(); step("the group is still offered when Naukri doesn't list it");

  const empty = await browser.newPage(); await empty.goto("https://www.naukri.com/ux-designer-jobs?jobAge=1&glbl_qcrc=1071"); await sleep(1000);
  assert.match(await empty.$eval(".jw-bar", (e) => e.textContent), /Nothing posted in the last day/);
  await empty.click(".jw-bar .jw-main"); await sleep(1800);
  assert.ok(empty.url().includes("jobAge=7")); assert.match(await empty.$eval(".jw-bar", (e) => e.textContent), /2 of 6/); await empty.close(); step("an empty search can be widened in one click");

  // The next page swaps the cards in place, as Naukri does.
  await page.evaluate(() => { const c = document.querySelector("[data-job-id]"); c.dataset.jobId = "281226000099"; c.querySelector(".title").textContent = "CAD Designer"; c.append(""); c.querySelector("h2").append(document.createElement("i")); }); await sleep(700);
  cards = await seen(); assert.equal(cards[0][1], false); step("reused cards are scored again");
  const before = hits.length; await sleep(3000); assert.equal(hits.length, before); step("nothing is loaded from Naukri that the person didn't open");

  await settings({ apiKey: "test-key" }); claudeMode = "roles";
  const r = await send({ type: "suggestRoles", settings: { ...PERSON, apiKey: "test-key" } });
  assert.deepEqual(r.roles, ["UX designer", "Product designer"]); assert.equal(r.by, "claude");
  claudeMode = "badkey"; const w = await send({ type: "suggestRoles", settings: { ...PERSON, apiKey: "test-key" } });
  assert.equal(w.by, "words"); assert.match(w.note, /API key/); assert.ok(w.roles.length); step("Claude suggests roles when there's a key, and a bad key falls back");
  } else {
  await settings({});
  let s = await check();
  assert.equal(Object.keys(s.seen).length, 2); assert.equal(s.jobs, undefined); assert.deepEqual(await alerts(), []);
  assert.ok(hits[0].includes("f_TPR=r86400"));
  const gap = (s.state.nextCheck - Date.now()) / 60000; assert.ok(gap > 4 && gap <= 10, String(gap));
  step(`first check only records existing jobs; next check in ${gap.toFixed(1)} min`);

  if (part === "scoring") {
  s = await check(); assert.equal(s.jobs, undefined); step("nothing new, no alert");

  listed = [4500000003, ...listed];
  s = await check();
  assert.equal(s.jobs.length, 1);
  assert.deepEqual([s.jobs[0].title, s.jobs[0].company, s.jobs[0].location, s.jobs[0].posted], ["Product Designer II", "Gamma SaaS", "Bengaluru (Remote)", "8 minutes ago"]);
  assert.equal(s.jobs[0].scoredBy, "keywords"); assert.ok((await alerts()).includes("job-4500000003"));
  step(`new job alerts with a keyword score (${s.jobs[0].score}/10)`);

  await settings({ apiKey: "test-key" }); layout = "componentkey"; listed = [4500000004, 4500000006, ...listed];
  s = await check();
  assert.ok(!hits.some((h) => h.includes("view/4500000006")), "unrelated jobs are not even opened");
  assert.equal(s.jobs[0].location, "Jaipur (On-site)"); assert.equal(s.jobs[0].posted, "12 minutes ago");
  assert.equal(s.jobs.length, 2, "layout change must not re-alert old jobs");
  assert.equal(s.jobs[0].title, "Staff Product Designer"); assert.equal(s.jobs[0].company, "Delta");
  assert.equal(s.jobs[0].scoredBy, "claude"); assert.equal(s.jobs[0].score, 4);
  const call = claudeCalls[0];
  assert.equal(call.body.model, "claude-opus-5-6"); assert.equal(call.headers.authorization, "Bearer test-key");
  assert.ok(JSON.stringify(call.body).includes("8+ years")); assert.ok(!JSON.stringify(call.body).includes("Ignore me"));
  assert.ok(JSON.stringify(call.body).includes(PERSON.profile.split("\n")[0])); // only the profile typed in Settings
  step("second layout read; Claude scores it and the seniority cap holds at 4");

  layout = "links"; claudeMode = "badkey"; listed = [4500000005, ...listed];
  s = await check();
  assert.equal(s.jobs[0].title, "UI/UX Designer"); assert.equal(s.jobs[0].scoredBy, "keywords"); assert.match(s.state.claudeNote, /API key/);
  step("third layout read; a bad key falls back to keyword scores");
  claudeMode = "ok";

  await ui.setViewport({ width: 464, height: 560, deviceScaleFactor: 2 }); await ui.reload(); await sleep(400);
  if (process.env.SHOTS) {
    await ui.screenshot({ path: `${process.env.SHOTS}/popup.png` });
    const opt = await browser.newPage(); await opt.setViewport({ width: 760, height: 900 });
    await opt.goto(`chrome-extension://${id}/options.html`); await sleep(400);
    await opt.screenshot({ path: `${process.env.SHOTS}/options.png`, fullPage: true });
    await opt.close();
  }

  // Settings: a typed-but-unconfirmed tag is kept, and saving writes the same shape the background script reads.
  const opt = await browser.newPage(); await opt.goto(`chrome-extension://${id}/options.html`); await sleep(500);
  const tag = await opt.evaluateHandle(() => [...document.querySelectorAll("label")].find((l) => l.textContent === "Titles to include").control);
  await tag.asElement().type("brand designer");
  // A LinkedIn link can't be saved until the notice is accepted.
  const off = () => opt.$eval("#save", (b) => b.disabled), told = () => opt.$eval("#message", (e) => e.textContent);
  assert.match(await opt.$eval("#notice", (e) => e.textContent), /doesn't allow automated checks.*background tab, using your account.*restrict your account/s);
  assert.ok(await off()); assert.equal(await told(), "Tick the LinkedIn box, or clear the link");
  await opt.click("#linkedinOk"); await sleep(200); assert.ok(!(await off()));
  await opt.click("#linkedinOk"); await sleep(200); assert.ok(await off());
  await opt.click("#linkedinOk"); await sleep(200);
  await opt.click("#save"); await sleep(600);
  assert.equal(await opt.$eval("#message", (e) => e.textContent), "Saved");
  const kept = (await store()).settings;
  assert.ok(kept.rolesInclude.startsWith("designer, ux, ui") && kept.rolesInclude.endsWith(", brand designer"), kept.rolesInclude);
  assert.equal(kept.apiKey, "test-key"); assert.equal(kept.startHour, 0); assert.equal(typeof kept.minMinutes, "number");
  assert.equal(kept.linkedinOk, true); assert.ok(kept.searchUrl);
  // Clearing the link hides the notice and withdraws the agreement, so a new link asks again.
  const link = (await opt.evaluateHandle(() => [...document.querySelectorAll("label")].find((l) => l.textContent === "LinkedIn search link").control)).asElement();
  await link.evaluate((e) => { e.focus(); e.select(); }); await opt.keyboard.press("Backspace"); await sleep(300);
  assert.equal(await opt.$("#notice"), null); await opt.click("#save"); await sleep(600);
  assert.equal((await store()).settings.linkedinOk, false); assert.equal((await store()).settings.searchUrl, "");
  await ui.evaluate((x) => chrome.storage.local.set({ settings: x }), kept);
  await opt.close(); step("settings load, edit and save, and a LinkedIn link needs the notice accepted");

  // Deleting: the × removes one job, Clear all removes the rest, Undo brings them back.
  const count = async () => (await store()).jobs.length;
  const total = await count(); assert.equal(total, 3);
  await ui.click(".close"); await sleep(400);
  assert.equal(await count(), 2); assert.ok(!(await alerts()).includes("job-4500000005"));
  await ui.click("#undoButton"); await sleep(400); assert.equal(await count(), 3);
  await ui.click(".close"); await sleep(400);
  await ui.click("#clear"); await sleep(400);
  assert.equal(await count(), 0); assert.equal(await ui.$$eval("#empty", (e) => e.length), 1);
  assert.equal(await ui.evaluate(() => chrome.action.getBadgeText({})), "");
  await ui.click("#undoButton"); await sleep(400); assert.equal(await count(), 2);
  await ui.click("#clear"); await sleep(400);
  s = await check(); assert.equal(s.jobs.length, 0);
  step("close, Clear all and Undo work, and deleted jobs don't return on the next check");

  } else {
  listed = [...Array(10).keys()].map((i) => 4600000000 + i).concat(listed);
  s = await check();
  assert.equal(s.jobs.filter((j) => j.status === "pending").length, 5);
  await ui.evaluate(() => chrome.alarms.create("queue", { when: Date.now() + 100 })); // skip the one-minute wait
  for (let i = 0; i < 100 && (await store()).jobs.some((j) => j.status === "pending"); i++) await sleep(500);
  await sleep(1500);
  assert.ok((await alerts()).includes("summary")); step("10 jobs at once are worked through in two runs, with one summary");

  const watchTabs = (await browser.pages()).filter((p) => p.url().startsWith("https://www.linkedin.com")).length;
  assert.equal(watchTabs, 1); step("only one watching tab is ever open");

  // As after a restart: the browser restores the tab, but the session's tab id is gone.
  await ui.evaluate(() => chrome.storage.session.clear()); await check();
  assert.equal((await browser.pages()).filter((p) => p.url().startsWith("https://www.linkedin.com")).length, 1); step("a restored tab is reused");
  await (await browser.pages()).find((p) => p.url().startsWith("https://www.linkedin.com")).close();
  s = await check(); assert.equal(s.state.misses, 0); step("a closed tab is replaced");

  mode = "blocked"; const before = hits.length;
  s = await check();
  assert.equal(s.state.stopped, "blocked"); assert.equal(hits.length, before + 1);
  assert.equal(await ui.evaluate(() => chrome.alarms.get("check").then((a) => a ?? null)), null);
  assert.ok((await alerts()).includes("stopped")); step("a refusal stops all checking after one request");

  mode = "signedout"; await send({ type: "resume" }); await sleep(700);
  for (let i = 0; i < 60 && (await store()).state.checking; i++) await sleep(500);
  assert.equal((await store()).state.stopped, "signedout"); step("being signed out stops checking");

  mode = "ok"; await send({ type: "resume" }); await sleep(700);
  for (let i = 0; i < 60 && (await store()).state.checking; i++) await sleep(500);
  s = await store(); assert.equal(s.state.stopped, null); assert.ok(s.state.nextCheck); step("resume starts it again");
  await send({ type: "pause" }); assert.equal((await store()).state.paused, true); step("pause works");
  }
  }
} catch (e) {
  failed = true; console.error(e);
} finally {
  await browser.close(); server.close(); rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
