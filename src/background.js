import { DEFAULT_SETTINGS } from "./defaults.js";
import { cleanSaved, isSkippedInternship, isWantedRole } from "./roles.js";
import { inHours, nextCheckAt } from "./schedule.js";
import { readJobPage, readSearchPage } from "./page.js";
import { keywordScore } from "./score.js";
import { suggestRoles } from "./naukri.js";
import { claudeProblem, claudeRoles, claudeScore } from "./claude.js";

const PER_RUN = 5; // job pages opened per run; the rest wait for the next minute
const BUSY_BATCH = 8; // above this, only strong matches get their own alert
const STRONG = 7;
const KEEP_JOBS = 200;
const DAY = 86_400_000;

const STOP_TEXT = {
  blocked: "LinkedIn refused the page, so checking has stopped. Leave it a few hours before you resume.",
  challenge: "LinkedIn wants a security check. Complete it yourself in the tab, then resume.",
  signedout: "You're signed out of LinkedIn. Sign in, then resume.",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
const set = (values) => chrome.storage.local.set(values);
const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await get("settings", {})) });
const getState = () => get("state", {});

// Read-then-write updates run one at a time so they can't overwrite each other.
let lock = Promise.resolve();
const locked = (fn) => (lock = lock.then(fn, fn));
const patchState = (patch) => locked(async () => set({ state: { ...(await getState()), ...patch } }));
const patchJob = (id, patch) =>
  locked(async () => set({ jobs: (await get("jobs", [])).map((j) => (j.id === id ? { ...j, ...patch } : j)) }));

const isSaved = async (id) => (await get("jobs", [])).some((j) => j.id === id);

async function updateBadge() {
  const state = await getState();
  const fresh = (await get("jobs", [])).filter((j) => j.status === "done" && !j.opened).length;
  await chrome.action.setBadgeBackgroundColor({ color: state.stopped ? "#B3261E" : "#0F5C4A" });
  await chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
  await chrome.action.setBadgeText({ text: state.stopped ? "!" : fresh ? String(Math.min(fresh, 99)) : "" });
}

async function scheduleNext() {
  if (!(await getSettings()).searchUrl) {
    await chrome.alarms.clear("check");
    return patchState({ nextCheck: null });
  }
  const when = nextCheckAt(Date.now(), await getSettings());
  await chrome.alarms.create("check", { when });
  await patchState({ nextCheck: when });
}

const notify = (id, title, message, contextMessage) =>
  chrome.notifications.create(id, { type: "basic", iconUrl: chrome.runtime.getURL("icon128.png"), title, message, ...(contextMessage && { contextMessage }), priority: 2 });

async function stop(problem) {
  await chrome.alarms.clear("check");
  await patchState({ stopped: problem, stoppedText: STOP_TEXT[problem], nextCheck: null });
  await notify("stopped", "Job Watch has stopped", STOP_TEXT[problem]);
}

// ---- The watching tab ----

async function watcherTab() {
  const { watchTabId } = await chrome.storage.session.get("watchTabId");
  if (watchTabId != null) return chrome.tabs.get(watchTabId).catch(() => null);
  // After a browser restart, reuse the restored tab instead of adding another.
  const tabUrl = await get("tabUrl", null);
  if (!tabUrl) return null;
  const old = (await chrome.tabs.query({ url: "https://www.linkedin.com/jobs/*" })).find((t) => t.url === tabUrl);
  if (old) await chrome.storage.session.set({ watchTabId: old.id });
  return old ?? null;
}

async function userIsViewing(tab) {
  if (!tab?.active) return false;
  const win = await chrome.windows.get(tab.windowId).catch(() => null);
  return Boolean(win?.focused);
}

/** Loads a URL in the watching tab and polls `reader` until `isDone` accepts the result. */
async function load(url, reader, isDone, timeout = 35_000) {
  const started = Date.now();
  let tab = await watcherTab();
  if (tab) {
    await chrome.tabs.update(tab.id, { url });
  } else {
    // Not pinned: some browsers (Dew) hold pinned pages at a fixed address.
    tab = await chrome.tabs.create({ url, active: false }).catch(() => null);
    if (!tab) return null; // no browser window is open
    await chrome.storage.session.set({ watchTabId: tab.id });
    await chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  }
  const remember = async () => set({ tabUrl: (await chrome.tabs.get(tab.id).catch(() => null))?.url ?? null });
  let last = null;
  while (Date.now() - started < timeout) {
    await sleep(1500);
    let result = null;
    try {
      [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: reader });
    } catch {
      continue; // still navigating, or an offline error page
    }
    if (!result || result.loadedAt < started - 500) continue; // still the previous page
    if (result.problem || (result.ready === "complete" && isDone(result, last))) {
      await remember();
      return result;
    }
    last = result;
  }
  if (last) await remember();
  else if (!(await userIsViewing(await watcherTab()))) {
    // The tab never loaded, perhaps because the browser put it to sleep. Start a new one next time.
    await chrome.storage.session.remove("watchTabId");
    await set({ tabUrl: null });
    await chrome.tabs.remove(tab.id).catch(() => {});
  }
  return last;
}

// ---- Checking and scoring ----

async function check() {
  const settings = await getSettings();
  const state = await getState();
  if (state.paused || state.stopped || !settings.searchUrl) return;

  if (state.postponed !== 3 && (await userIsViewing(await watcherTab()))) {
    // Don't pull the page away while it's being read. Wait a minute, three times at most.
    await patchState({ postponed: (state.postponed ?? 0) + 1 });
    await chrome.alarms.create("check", { delayInMinutes: 1 });
    await patchState({ nextCheck: Date.now() + 60_000 });
    return;
  }
  await patchState({ postponed: 0, checking: true });

  const url = settings.searchUrl;
  const page = await load(url, readSearchPage, (r, last) => r.empty || (r.jobs.length > 0 && r.jobs.length === last?.jobs.length));
  if (page?.problem) return stop(page.problem);
  if (!page || (!page.jobs.length && !page.empty)) {
    const misses = (state.misses ?? 0) + 1;
    await patchState({ misses, note: "Couldn't read any jobs on the last check." });
    if (misses === 3) await notify("unreadable", "Job Watch can't read your search", "Three checks in a row found no jobs. LinkedIn may have changed its page, or you may be offline.");
    return;
  }

  const now = Date.now();
  const seen = await get("seen", {});
  const firstRun = state.baseline !== url;
  const unseen = page.jobs.filter((j) => !seen[j.id]);
  const found = unseen.filter((j) => isWantedRole(j.title, settings));
  for (const j of page.jobs) seen[j.id] = now;
  for (const [id, t] of Object.entries(seen)) if (now - t > 30 * DAY) delete seen[id];

  if (!firstRun && found.length) {
    const quiet = found.length > BUSY_BATCH;
    const fresh = found.map((j) => ({ ...j, url: `https://www.linkedin.com/jobs/view/${j.id}/`, firstSeen: now, status: "pending", quiet }));
    await locked(async () => set({ seen, jobs: [...fresh, ...(await get("jobs", []))].slice(0, KEEP_JOBS) }));
  } else {
    await set({ seen });
  }
  await patchState({ lastCheck: now, misses: 0, note: null, baseline: url, listed: page.jobs.length, matching: page.jobs.filter((j) => isWantedRole(j.title, settings)).length });
}

async function processQueue() {
  const settings = await getSettings();
  const pending = (await get("jobs", [])).filter((j) => j.status === "pending").reverse();
  for (const job of pending.slice(0, PER_RUN)) {
    const state = await getState();
    if (state.paused) return;
    if (!(await isSaved(job.id))) continue; // deleted while it waited
    let full = job;
    if (!state.stopped) {
      const page = await load(job.url, readJobPage, (r) => r.description.length > 200, 20_000);
      if (page?.problem) await stop(page.problem);
      else if (page) full = { ...job, title: job.title || page.title, company: job.company || page.company, reposted: page.reposted, crowded: page.crowded, header: page.header, description: page.description };
    }
    if ((!job.title && !isWantedRole(full.title, settings)) || isSkippedInternship(full.header, settings)) {
      await locked(async () => set({ jobs: (await get("jobs", [])).filter((j) => j.id !== job.id) }));
      continue;
    }
    let result = keywordScore(full, settings);
    if (settings.apiKey && full.description) {
      try {
        result = await claudeScore(full, settings);
        await patchState({ claudeNote: null });
      } catch (error) {
        console.warn("Claude scoring failed:", error?.message);
        await patchState({ claudeNote: claudeProblem(error) });
      }
    }
    if (!(await isSaved(job.id))) continue; // deleted while it was being scored
    const { title, company, reposted, crowded } = full;
    await patchJob(job.id, { title, company, reposted, crowded, ...result, status: "done" });
    if (result.score >= Math.max(settings.minScore, job.quiet ? STRONG : 1)) {
      await notify(
        `job-${job.id}`,
        `${result.score}/10 · ${title || "New job"}`,
        [company, job.location].filter(Boolean).join(" · ") || "Open to see the details",
        [result.reason, result.gap && `Gap: ${result.gap}`].filter(Boolean).join(". "),
      );
    }
    await updateBadge();
  }

  const jobs = await get("jobs", []);
  if (jobs.some((j) => j.status === "pending")) {
    await chrome.alarms.create("queue", { delayInMinutes: 1 });
    return;
  }
  const quiet = jobs.filter((j) => j.quiet);
  if (quiet.length) {
    const top = Math.max(...quiet.map((j) => j.score));
    await locked(async () => set({ jobs: (await get("jobs", [])).map(({ quiet: _, ...j }) => j) }));
    await notify("summary", `${quiet.length} new jobs found`, `Best match: ${top}/10. Open Job Watch to see them all.`);
  }
}

let running = null;
function run({ checkFirst }) {
  if (running) return running;
  // Extension calls keep the service worker awake during slow page loads and scoring.
  const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20_000);
  running = (async () => {
    try {
      if (checkFirst) await check();
      await processQueue();
    } catch (error) {
      console.error(error);
      await patchState({ note: "Something went wrong on the last check. It will try again." });
    } finally {
      clearInterval(awake);
      running = null;
      await patchState({ checking: false });
      await updateBadge();
    }
  })();
  return running;
}

async function scheduledCheck() {
  const settings = await getSettings();
  await scheduleNext(); // booked first, so an interrupted run can't end the watch
  if (inHours(Date.now(), settings)) await run({ checkFirst: true });
}

async function boot(details) {
  if (details?.reason === "update") {
    const settings = await getSettings();
    await locked(async () => set({ jobs: cleanSaved(await get("jobs", []), settings) }));
    // Same search as before, so the next check must not count as a first run.
    if ((await getState()).baseline) await patchState({ baseline: settings.searchUrl });
  }
  const { paused, stopped } = await getState();
  await patchState({ checking: false, postponed: 0 });
  await updateBadge();
  if (paused || stopped || !(await getSettings()).searchUrl) return;
  if (inHours(Date.now(), await getSettings())) await chrome.alarms.create("check", { delayInMinutes: 0.5 });
  else await scheduleNext();
}

async function openJob(id) {
  const job = (await get("jobs", [])).find((j) => j.id === id);
  if (!job) return;
  const tab = await chrome.tabs.create({ url: job.url });
  await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
  await patchJob(id, { opened: true });
  await updateBadge();
}

function readGroups() {
  const box = document.querySelector('[data-filter-id="glbl_RoleCat"], [data-filter-id]');
  let node = box?.[Object.keys(box).find((k) => k.startsWith("__reactFiber"))];
  for (let i = 0; node && i < 14; i++, node = node.return) {
    const list = node.memoizedProps?.clusters?.glbl_RoleCat;
    if (Array.isArray(list)) return list.map(({ id, label, count }) => ({ id: String(id), label: String(label), count: Number(count) }));
  }
  return [];
}

chrome.runtime.onInstalled.addListener(boot);
chrome.runtime.onStartup.addListener(boot);
chrome.alarms.onAlarm.addListener((alarm) => (alarm.name === "check" ? scheduledCheck() : run({ checkFirst: false })));

chrome.notifications.onClicked.addListener(async (id) => {
  chrome.notifications.clear(id);
  if (id.startsWith("job-")) return openJob(id.slice(4));
  const tab = id === "stopped" ? await watcherTab() : null;
  if (tab) {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
  } else {
    await chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?tab") });
  }
});

const actions = {
  async checkNow() {
    const { lastCheck, paused, stopped } = await getState();
    if (paused || stopped || running) return;
    if (Date.now() - (lastCheck ?? 0) < 60_000) return { error: "Checked less than a minute ago." };
    await patchState({ postponed: 3 }); // asked for by hand, so don't wait
    scheduledCheck();
  },
  async pause() {
    await chrome.alarms.clear("check");
    await patchState({ paused: true, nextCheck: null });
  },
  async resume() {
    await patchState({ paused: false, stopped: null, stoppedText: null, note: null, misses: 0 });
    await updateBadge();
    if (inHours(Date.now(), await getSettings())) scheduledCheck();
    else await scheduleNext();
  },
  async settingsChanged() {
    const { paused, stopped } = await getState();
    if (!paused && !stopped) await scheduleNext();
  },
  open: ({ id }) => openJob(id),
  // Deleted jobs stay in `seen`, so the next check doesn't bring them back.
  async remove({ ids }) {
    await locked(async () => set({ jobs: (await get("jobs", [])).filter((j) => !ids.includes(j.id)) }));
    for (const id of ids) chrome.notifications.clear(`job-${id}`);
    await updateBadge();
  },
  async restore({ jobs }) {
    await locked(async () => {
      const now = await get("jobs", []);
      const back = jobs.filter((j) => !now.some((n) => n.id === j.id));
      await set({ jobs: [...now, ...back].sort((a, b) => b.firstSeen - a.firstSeen).slice(0, KEEP_JOBS) });
    });
    if (jobs.some((j) => j.status === "pending")) await chrome.alarms.create("queue", { delayInMinutes: 0.5 });
    await updateBadge();
  },
  settings: () => chrome.runtime.openOptionsPage(),
  /** Works on what's typed in Settings, saved or not. Claude is used only when there's a key. */
  async suggestRoles({ settings }) {
    if (settings.apiKey) {
      try {
        return { ...(await claudeRoles(settings)), by: "claude" };
      } catch (error) {
        console.warn("Claude couldn't suggest roles:", error?.message);
        return { ...suggestRoles(settings.profile), by: "words", note: claudeProblem(error).replace(/ Using keyword scores.*| Used its keyword score\.| couldn't score the last job\./, (m) => (m.includes("couldn't") ? " couldn't suggest roles." : "")) };
      }
    }
    return { ...suggestRoles(settings.profile), by: "words" };
  },
  /** The role groups Naukri lists on the page the person has open, with their codes. Only the page itself can see them. */
  async naukriGroups(_message, sender) {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: sender.tab.id }, world: "MAIN", func: readGroups });
    return { groups: result ?? [] };
  },
  testAlert: () => notify("test", "8/10 · Test alert", "Job Watch alerts are working."),
};

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const action = actions[message.type];
  if (!action) return false;
  Promise.resolve(action(message, sender)).then((r) => reply(r ?? {}), (e) => reply({ error: e.message }));
  return true;
});
