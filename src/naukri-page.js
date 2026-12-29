// Runs on Naukri pages the person opens. It only reads the jobs already on screen: it never loads pages itself.
import { DEFAULT_SETTINGS } from "./defaults.js";
import { firstListed, isResultsPage, knownGroup, pageRole, pickGroup, roleList } from "./naukri.js";
import { isWantedRole, words } from "./roles.js";
import { keywordScore } from "./score.js";

const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k === "onclick" ? (e.onclick = v) : e.setAttribute(k, v); e.append(...kids); return e; };
const LOW = 5; // jobs scoring below this are hidden with the ones for other roles
const around = 2 * Math.PI * 17.5;

const css = (font) => `
@font-face { font-family: "Allo"; src: url("${font}") format("woff2"); font-weight: 100 900; }
.jw-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 16px; padding: 12px 12px 12px 16px; border: 1px solid #e6e7e6; border-radius: 16px; background: #fff; color: #161617; font: 400 13px/1.45 Allo, system-ui, sans-serif; }
.jw-bar p { flex: 1 1 220px; margin: 0; } .jw-bar strong { font-weight: 500; } .jw-bar span { color: #535253; }
.jw-bar button { min-height: 32px; border: 1px solid #e6e7e6; border-radius: 12px; padding: 0 12px; background: #fff; color: #161617; font: 500 13px/1.45 Allo, system-ui, sans-serif; cursor: pointer; }
.jw-bar button:hover { background: #f6f6f6; } .jw-bar button.jw-main { border-color: #0f5c4a; background: #0f5c4a; color: #fff; } .jw-bar button.jw-main:hover { background: #0c4b3d; }
.jw-bar button:focus-visible { outline: 2px solid #0f5c4a; outline-offset: 2px; }
.jw-fit { display: flex; align-items: center; gap: 12px; margin: 0 0 12px; color: #161617; font: 400 13px/1.45 Allo, system-ui, sans-serif; }
.jw-fit small { display: block; color: #535253; font-size: 12px; }
.jw-ring { --mid: calc(min(var(--t), 1 - var(--t)) * 2); position: relative; display: grid; flex: none; place-items: center; width: 40px; height: 40px; color: oklch(calc(.57 + var(--mid) * .14) calc(.19 - var(--mid) * .03) calc(25 + var(--t) * 124)); }
.jw-ring > span { position: absolute; inset: 0; } .jw-ring svg { display: block; width: 40px; height: 40px; margin: 0; } .jw-ring b { position: relative; margin: 0; color: #161617; font-size: 15px; font-weight: 500; font-variant-numeric: tabular-nums; }
[data-job-id].jw-off { display: none !important; } .jw-all [data-job-id].jw-off { display: block !important; opacity: .55; }`;

function ring(score) {
  const box = el("span", { class: "jw-ring", role: "img", "aria-label": `Match ${score} out of 10`, style: `--t: ${(score - 1) / 9}` });
  box.innerHTML = `<span><svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="4" aria-hidden="true"><circle cx="20" cy="20" r="17.5" stroke-opacity=".2"/><circle cx="20" cy="20" r="17.5" stroke-linecap="round" stroke-dasharray="${around * score / 10} ${around}" transform="rotate(-90 20 20)"/></svg></span><b>${score}</b>`;
  return box;
}

export function readCard(card) {
  const text = (sel) => card.querySelector(sel)?.textContent.replace(/\s+/g, " ").trim() ?? "";
  const tags = [...card.querySelectorAll(".tag-li")].map((t) => t.textContent.trim());
  const min = text(".expwdth").match(/^(\d+)/)?.[1];
  return { id: card.dataset.jobId, title: text("a.title"), company: text(".comp-name"), location: text(".locWdth"), minYears: min == null ? undefined : Number(min), description: [text(".job-desc"), ...tags].join(", "), short: true };
}

/** Scores the cards on the page. Returns how many there are and how many fit. */
export function mark(root, settings, now = Date.now()) {
  const noInterns = words(settings.rolesExclude).includes("internship"); // some only say so in the description
  let all = 0, fit = 0;
  for (const card of root.querySelectorAll("[data-job-id]")) {
    const job = readCard(card);
    if (!job.title) continue;
    const key = `${job.id} ${job.title}`; // Naukri reuses card elements between pages
    if (card.dataset.jw !== key || !card.querySelector(".jw-fit")) {
      card.querySelector(".jw-fit")?.remove();
      const { score, reason, gap } = keywordScore(job, settings);
      const day = firstListed(job.id, now), old = day && now - day > 21 * 86_400_000;
      const more = [gap, old && `First listed ${new Date(day).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })}, so likely a repost`].filter(Boolean).join(". ");
      card.dataset.jw = key;
      card.classList.toggle("jw-off", !isWantedRole(job.title, settings) || score < LOW || (noInterns && /\binternship/i.test(job.description)));
      const why = score >= LOW && /^None of your/.test(reason) ? "Right kind of title, but the card names none of your skills" : reason;
      (card.querySelector(".cust-job-tuple") ?? card).prepend(el("div", { class: "jw-fit" }, ring(score), el("div", {}, why, ...(more ? [el("small", {}, more)] : []))));
    }
    all++; if (!card.classList.contains("jw-off")) fit++;
  }
  return { all, fit };
}

export function bar({ all, fit, ready, showing, group, onShow, onGroup, onSettings }) {
  if (!ready) return el("div", { class: "jw-bar" }, el("p", {}, el("strong", {}, "Job Watch doesn't know your role yet. "), el("span", {}, "Add a role or resume to see how well these jobs fit.")), el("button", { type: "button", class: "jw-main", onclick: onSettings }, "Open settings"));
  const off = all - fit;
  return el("div", { class: "jw-bar" },
    el("p", { role: "status" }, el("strong", {}, `${fit} of ${all} jobs on this page fit you.`), ...(group ? [" ", el("span", {}, `Naukri mixes other work into this search. ${group.label} is the closest group.`)] : [])),
    ...(group ? [el("button", { type: "button", class: "jw-main", onclick: onGroup }, `Show only ${group.label}`)] : []),
    ...(off ? [el("button", { type: "button", onclick: onShow }, showing ? `Hide ${off} poor fits` : `Show ${off} hidden`)] : []));
}

export const emptyBar = (days, onWiden) => el("div", { class: "jw-bar" },
  el("p", { role: "status" }, el("strong", {}, `Nothing posted in the last ${days === 1 ? "day" : `${days} days`}. `), el("span", {}, "New jobs in one group can take a few days to show up.")),
  el("button", { type: "button", class: "jw-main", onclick: onWiden }, "Look back 7 days"));

async function start() {
  const style = el("style"); style.textContent = css(chrome.runtime.getURL("fonts/Allo.woff2"));
  let settings, shown = "", showing = false, group = null, asked = "", timer;
  const load = async () => { settings = { ...DEFAULT_SETTINGS, ...(await chrome.storage.local.get("settings")).settings }; };
  await load();

  async function draw() {
    const cards = document.querySelectorAll("[data-job-id]");
    const none = document.querySelector('[class*="no-result-container"]');
    if (!isResultsPage(location.href) || (!cards.length && !none)) { shown = ""; return document.querySelector(".jw-bar")?.remove(); }
    if (!style.isConnected) document.head.append(style);
    if (!cards.length) {
      const wider = new URL(location.href), days = Number(wider.searchParams.get("jobAge"));
      if (!days || days >= 7 || none.querySelector(".jw-bar")) return;
      wider.searchParams.set("jobAge", "7"); shown = "";
      return none.prepend(emptyBar(days, () => { location.href = wider.href; }));
    }
    const ready = Boolean(settings.rolesInclude || roleList(settings).length);
    const counts = ready ? mark(document, settings) : { all: cards.length, fit: 0 };

    const url = new URL(location.href), role = pageRole(url.href), code = url.searchParams.get("glbl_qcrc");
    if (ready && asked !== url.href) {
      asked = url.href; group = null;
      if (code) {
        // Remember the group used for this role, so its next link opens with it.
        const { naukriGroups = {} } = await chrome.storage.local.get("naukriGroups");
        if (naukriGroups[role] !== code) await chrome.storage.local.set({ naukriGroups: { ...naukriGroups, [role]: code } });
      } else {
        const { groups = [] } = (await chrome.runtime.sendMessage({ type: "naukriGroups" })) ?? {};
        group = groups.length === 1 ? null : pickGroup(role, groups, settings.profile) ?? knownGroup(role, settings.profile);
      }
    }
    document.documentElement.classList.toggle("jw-all", showing);
    const state = JSON.stringify([counts, ready, showing, group?.id]);
    const old = document.querySelector(".jw-bar");
    if (old && state === shown) return;
    shown = state; old?.remove();
    document.querySelector("[data-job-id]").parentElement.prepend(bar({
      ...counts, ready, showing, group,
      onShow: () => { showing = !showing; draw(); },
      onGroup: () => { url.searchParams.set("glbl_qcrc", group.id); location.href = url.href; },
      onSettings: () => chrome.runtime.sendMessage({ type: "settings" }),
    }));
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => draw().catch(() => {}), 250); };
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
  chrome.storage.onChanged.addListener(async (c) => { if (!c.settings) return; await load(); asked = ""; for (const x of document.querySelectorAll("[data-jw]")) delete x.dataset.jw; soon(); });
  soon();
}
if (globalThis.chrome?.runtime?.id) start();
export const pageStyle = css;
