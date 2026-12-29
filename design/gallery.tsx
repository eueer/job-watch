// The real popup and settings with made-up jobs, one board per state. Used for the design canvas and for visual checks.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Cancel01Icon, Clock01Icon, JobSearchIcon, Notification03Icon, PauseIcon, PlayIcon, RefreshIcon, Settings02Icon, ViewIcon } from "@hugeicons/core-free-icons";
import "../src/ui/ui.css";
import "./gallery.css";
import { Icon } from "../src/arc/lib/icons";
import { Badge } from "../src/arc/badge/badge";
import { Button } from "../src/arc/button/button";
import { StatusDot } from "../src/arc/status-dot/status-dot";
import { DEFAULT_SETTINGS } from "../src/defaults.js";
import { bar, mark, pageStyle } from "../src/naukri-page.js";
import { Popup, ScoreRing, type Job, type State } from "../src/ui/Popup";
import { Settings } from "../src/ui/Settings";

const now = Date.UTC(2026, 11, 24, 8, 4); // 1:34 pm IST
const min = 60_000;
const jobs: Job[] = [
  { id: "1", title: "Product Designer", company: "Northwind Pay", location: "Jaipur (Hybrid)", score: 9, reason: "B2B retail at your level, with design systems and usability testing", posted: "8 minutes ago", firstSeen: now - 4 * min },
  { id: "2", title: "Senior UX Designer", company: "Fernhill Health", location: "Bengaluru (Remote)", score: 6, reason: "Strong skills match", gap: "asks for 5+ years", posted: "25 minutes ago", firstSeen: now - 13 * min, crowded: true },
  { id: "3", title: "UI/UX Designer", company: "Tidewater Travel", location: "Mumbai (On-site)", score: 8, reason: "Mobile app and onboarding work, 2 to 4 years", posted: "1 hour ago", firstSeen: now - 52 * min, opened: true },
  { id: "4", title: "Head of Design", company: "Oakline Interiors", location: "Jaipur (On-site)", score: 3, reason: "Retail product you know well", gap: "asks for 10+ years", posted: "3 hours ago", firstSeen: now - 170 * min, reposted: true },
];
const base: State = { lastCheck: now - 4 * min, nextCheck: now + 3 * min, listed: 12, matching: 4 };
const nothing = () => {};
const searches = ["UI UX designer", "Product designer"].map((role) => ({ role, url: "" }));
const popup = (state: State, list: Job[], extra = {}) =>
  <Popup state={state} jobs={list} hasKey now={now} onAction={nothing} onOpen={nothing} onRemove={nothing} onUndo={nothing} naukri={searches} {...extra} />;
const settings = <Settings onRead={async () => ({})} onSuggest={async () => ({ roles: [], years: null, by: "words" as const })} onSave={async () => {}} onTest={async () => {}} initial={{ ...DEFAULT_SETTINGS,
  linkedinOk: true,
  searchUrl: "https://www.linkedin.com/jobs/search-results/?keywords=Product%20Designer&f_TPR=r86400",
  rolesInclude: "designer, ux, ui, user experience, product design, design lead, head of design",
  rolesExclude: "engineer, cad, mechanical, fashion, furniture, interior designer, graphic designer, intern, internship",
  roles: "UI UX designer, Product designer", years: 3,
  skills: "user research, usability testing, prototyping, design systems, wireframing, figma, framer",
  profile: "Product designer with 3 years of experience in B2B retail, based in Jaipur.\n\nExperience\n- Designed a stock tracking tool for store teams\n- Ran usability tests with shop managers\n\nSkills\nInteraction design, prototyping, usability testing, design systems" }} />;

const swatches = [["Background", "--background"], ["Surface", "--surface"], ["Muted", "--surface-muted"], ["Border", "--border-strong"], ["Text", "--foreground"], ["Secondary text", "--text-secondary"], ["Match green", "--link-accent"], ["Green tint", "--accent-subtle"], ["Warning", "--warning"], ["Danger", "--danger"]];
const icons: [string, typeof ViewIcon][] = [["RefreshIcon", RefreshIcon], ["PauseIcon", PauseIcon], ["PlayIcon", PlayIcon], ["Settings02Icon", Settings02Icon], ["Cancel01Icon", Cancel01Icon], ["Clock01Icon", Clock01Icon], ["JobSearchIcon", JobSearchIcon], ["Notification03Icon", Notification03Icon]];
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="part"><h2>{title}</h2>{children}</section>;
const foundations = <main className="found">
  <h1>Foundations</h1>
  <Part title="Color"><div className="swatches">{swatches.map(([n, v]) => <div key={n}><i style={{ background: `var(${v})` }} /><strong>{n}</strong><span>{v}</span></div>)}</div></Part>
  <Part title="Type, set in Allo"><div className="types">
    {[["Page title", 24, 500], ["Header", 15, 500], ["Job title", 14, 500], ["Body", 13, 400], ["Details", 12, 400]].map(([n, size, weight]) =>
      <div key={n}><span>{n}, {size}px {weight === 500 ? "Medium" : "Regular"}</span><p style={{ fontSize: size, fontWeight: weight }}>Senior UX Designer in Jaipur, 9 out of 10</p></div>)}
  </div></Part>
  <Part title="Match score"><div className="scores">
    {Array.from({ length: 10 }, (_, i) => <ScoreRing key={i} score={i + 1} />)}
  </div></Part>
  <Part title="Hugeicons, 1.6 stroke"><div className="icons">{icons.map(([n, i]) => <div key={n}><Icon icon={i} size={20} /><span>{n}</span></div>)}</div></Part>
  <Part title="UIarc parts in use"><div className="parts">
    <Button size="sm">Primary</Button><Button size="sm" variant="secondary">Secondary</Button><Button size="sm" variant="ghost">Ghost</Button>
    <Badge size="sm">Reposted</Badge><Badge size="sm" tone="warning">Over 100 applicants</Badge>
    <StatusDot size="sm" status="online" label="Watching" /><StatusDot size="sm" status="offline" label="Paused" /><StatusDot size="sm" status="busy" label="Stopped" />
  </div></Part>
</main>;

// Naukri's own page with Job Watch's bar and scores drawn on it by the real code. The jobs are made up.
const person = { ...DEFAULT_SETTINGS, years: 3, roles: "UI UX designer, Product designer", rolesInclude: "designer, ux, ui", rolesExclude: "architect, intern", skills: "usability testing, prototyping, design systems, figma", profile: "Product designer in B2B retail, based in Jaipur" };
const found: [string, string, string, string, string, string, string[]][] = [
  ["281226000001", "Product Designer", "Northwind Pay", "2-5 Yrs", "Jaipur", "Own a B2B retail mobile app from research to release", ["Figma", "Prototyping", "Usability testing"]],
  ["220424001506", "UI/UX Designer", "Tidewater Travel", "3-6 Yrs", "Noida", "Design booking flows with a small team", ["Figma", "Wireframing"]],
  ["281226000003", "Senior UX Designer", "Fernhill Health", "5-9 Yrs", "Bengaluru", "Lead patient-facing journeys", ["Design systems", "Figma"]],
  ["281226000004", "Junior Architect Designer", "Oakline Interiors", "1-3 Yrs", "Mumbai", "Drawings for homes", ["AutoCAD"]],
];
function NaukriPage() {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = list.current!; if (root.querySelector(".jw-bar")) return;
    const style = document.createElement("style"); style.textContent = pageStyle("fonts/Allo.woff2"); document.head.append(style);
    const counts = mark(root, person, Date.UTC(2026, 11, 28));
    root.prepend(bar({ ...counts, ready: true, showing: false, group: { id: "1071", label: "UI / UX" }, onShow: nothing, onGroup: nothing, onSettings: nothing }));
  }, []);
  return <main className="nk" ref={list}>{found.map(([id, title, company, years, place, about, tags]) => <div key={id} data-job-id={id}>
    <h2><a className="title">{title}</a></h2><a className="comp-name">{company}</a>
    <p><span className="expwdth">{years}</span> · <span className="locWdth">{place}</span></p><p className="job-desc">{about}</p>
    <p>{tags.map((t, i) => <span key={t}>{i > 0 && " · "}<span className="tag-li">{t}</span></span>)}</p>
  </div>)}</main>;
}

export const boards: Record<string, ReactNode> = {
  jobs: popup(base, jobs),
  best: popup(base, jobs, { sort: "best", hasKey: false }),
  undo: popup(base, jobs.slice(1), { removed: [jobs[0]] }),
  scoring: popup({ ...base, checking: true }, [{ id: "5", title: "Product Designer II", company: "Harbor Learning", location: "Jaipur (Hybrid)", posted: "2 minutes ago", firstSeen: now, status: "pending" }, ...jobs.slice(0, 2)]),
  empty: popup({ ...base, matching: 0 }, []),
  first: popup({ nextCheck: now + min }, []),
  paused: popup({ ...base, paused: true, nextCheck: null }, jobs.slice(0, 2)),
  stopped: popup({ ...base, stopped: "signedout", stoppedText: "You're signed out of LinkedIn. Sign in, then resume.", nextCheck: null }, jobs.slice(0, 2)),
  setup: popup({}, [], { setup: true, naukri: [] }),
  settings, foundations, naukri: <NaukriPage />,
};
const q = new URLSearchParams(location.search);
document.documentElement.dataset.theme = q.get("theme") ?? "light";
document.documentElement.dataset.board = q.get("board") ?? "jobs";
createRoot(document.getElementById("root")!).render(boards[q.get("board") ?? "jobs"]);
