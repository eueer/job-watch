// These functions are injected into the LinkedIn tab, so each must be fully self-contained.

/** Reads the page status and the job cards on a search page. */
export function readSearchPage() {
  const nav = performance.getEntriesByType("navigation")[0];
  const text = document.body?.innerText ?? "";
  const path = location.pathname;
  let problem = null;
  if ([403, 429, 999].includes(nav?.responseStatus)) problem = "blocked";
  else if (/^\/(checkpoint|authwall)/.test(path) || document.querySelector('iframe[src*="captcha"], #captcha-internal')) problem = "challenge";
  else if (/^\/(login|uas)/.test(path) || document.querySelector('a[href*="nav-header-signin"], form.login__form')) problem = "signedout";

  const jobs = new Map();
  const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
  const noise = /^(promoted|viewed|saved|applied|easy apply|actively (hiring|recruiting|reviewing)|be an early applicant|dismiss|new|reposted|·|•)|verif|applicants?$|connections? work|alumni|school|your profile|logo$/i;
  const isAge = /\b\d+\s*(second|minute|hour|day|week|month|min|hr|[smhdw])s?\s+ago\b|just now/i;

  const add = (id, card) => {
    if (!id) return;
    const lines = [];
    // A background tab gives one run-on line of text, so read each paragraph by itself.
    const parts = [...(card?.querySelectorAll("p") ?? [])]
      .filter((p) => !p.querySelector("p"))
      .map((p) => (p.querySelector('span[aria-hidden="true"]') ?? p).textContent);
    for (const raw of parts.length > 1 ? parts : (card?.innerText || card?.textContent || "").split("\n")) {
      const line = clean(raw).replace(/\s*\(Verified job\)|\s+with verification$/gi, "").trim();
      if (line && !lines.includes(line)) lines.push(line);
    }
    const useful = lines.filter((l) => !noise.test(l) && !isAge.test(l));
    // Titles carry a second, hidden copy for screen readers. Keep one.
    const once = (t) => t.replace(/\s+with verification$/i, "").replace(/^(.{4,}?)\s*\1$/, "$1");
    const pick = (sel) => {
      const el = card?.querySelector(sel);
      return once(clean((el?.querySelector('[aria-hidden="true"]') ?? el)?.innerText?.split("\n")[0]));
    };
    const job = {
      id,
      title: pick(".job-card-list__title--link, .job-card-list__title, .base-search-card__title") || once(useful[0] ?? ""),
      company: pick(".artdeco-entity-lockup__subtitle, .base-search-card__subtitle") || useful[1] || "",
      location: pick(".artdeco-entity-lockup__caption, .job-search-card__location") || useful[2] || "",
      posted: lines.join(" ").match(isAge)?.[0] ?? "",
      promoted: lines.some((l) => /^promoted/i.test(l)),
    };
    const old = jobs.get(id);
    if (!old || (!old.company && job.company)) jobs.set(id, job);
  };

  for (const el of document.querySelectorAll('[data-occludable-job-id], [data-job-id], [data-entity-urn*="jobPosting:"], [componentkey*="job-card"]')) {
    const key = el.getAttribute("data-occludable-job-id") || el.getAttribute("data-job-id") || el.getAttribute("data-entity-urn") || el.getAttribute("componentkey");
    add(key.match(/\d{8,}/)?.[0], el);
  }
  const main = document.querySelector("main") ?? document.body;
  for (const a of main?.querySelectorAll('a[href*="/jobs/view/"], a[href*="currentJobId="]') ?? []) {
    const u = new URL(a.href, location.href);
    const id = u.searchParams.get("currentJobId") || u.pathname.match(/\/jobs\/view\/(?:[^/]*?-)?(\d{8,})/)?.[1];
    if (!jobs.has(id)) add(id, a.closest("li") ?? a);
  }
  return {
    loadedAt: performance.timeOrigin,
    ready: document.readyState,
    problem,
    empty: /no matching jobs|no results found|couldn.t find a match/i.test(text),
    jobs: [...jobs.values()],
  };
}

/** Reads one job page: a header with title, company and place, plus the description. */
export function readJobPage() {
  const nav = performance.getEntriesByType("navigation")[0];
  const path = location.pathname;
  let problem = null;
  if ([403, 429, 999].includes(nav?.responseStatus)) problem = "blocked";
  else if (/^\/(checkpoint|authwall)/.test(path) || document.querySelector('iframe[src*="captcha"], #captcha-internal')) problem = "challenge";
  else if (/^\/(login|uas)/.test(path)) problem = "signedout";

  const main = (document.querySelector("main") ?? document.body)?.innerText ?? "";
  const at = main.search(/^\s*(About the job|Job description)\s*$/im);
  const box = document.querySelector("#job-details, .jobs-description__content, .show-more-less-html__markup")?.innerText ?? "";
  let description = box.trim();
  if (description.length < 200 && at >= 0) {
    description = main.slice(at).split(/\n\s*(?:Similar jobs|More jobs|People also viewed|Set alert for similar jobs|About the company)\s*\n/i)[0].trim();
  }
  const [title = "", company = ""] = document.title.replace(/^\(\d+\)\s*/, "").split(" | ");
  return {
    loadedAt: performance.timeOrigin,
    ready: document.readyState,
    problem,
    reposted: /\breposted\b/i.test(main.slice(0, 1500)),
    crowded: /over 100 (applicants|people clicked)/i.test(main.slice(0, 1500)),
    title: company && company !== "LinkedIn" ? title.trim() : "",
    company: company !== "LinkedIn" ? company.trim() : "",
    header: (at >= 0 ? main.slice(0, at) : main).trim().slice(0, 1200),
    description: description.slice(0, 12000),
  };
}
