// Store screenshots: the real popup, settings and Naukri bar, with made-up jobs and a made-up person.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/ui/ui.css";
import "../../design/gallery.css";
import "./images.css";
import { DEFAULT_SETTINGS } from "../../src/defaults.js";
import { bar, mark, pageStyle } from "../../src/naukri-page.js";
import { keywordScore } from "../../src/score.js";
import { Popup, type Job } from "../../src/ui/Popup";
import { Settings } from "../../src/ui/Settings";

const now = Date.UTC(2026, 11, 28, 5, 34), min = 60_000; // 11:04 am IST
const nothing = () => {};
const person = {
  ...DEFAULT_SETTINGS, years: 4, linkedinOk: true,
  searchUrl: "https://www.linkedin.com/jobs/search/?keywords=Data%20Analyst&location=India&f_TPR=r86400",
  roles: "Data analyst, Business analyst", rolesInclude: "data analyst, business analyst, analytics, bi analyst",
  rolesExclude: "intern, interns, internship, internships", skills: "sql, python, power bi, tableau, excel",
  profile: "Data analyst with 4 years of experience in retail and logistics, based in Bengaluru.\n\nExperience\n- Weekly sales and stock reports for a retail chain\n- Delivery time dashboards for a logistics team\n\nSkills\nSQL, Python, Power BI, Tableau, Excel",
};
const post = (id: string, title: string, company: string, location: string, posted: string, ago: number, description: string, extra = {}): Job => {
  const job = { id, title, company, location, posted, description, firstSeen: now - ago * min, status: "done", ...extra };
  return { ...job, ...keywordScore(job, person) }; // the scores and reasons are the ones Job Watch would give
};
const jobs = [
  post("1", "Data Analyst", "Northwind Retail", "Bengaluru (Hybrid)", "6 minutes ago", 3, "3 to 5 years of experience with SQL, Python, Power BI and Tableau in a retail or logistics business."),
  post("2", "Senior Analytics Associate", "Harbor Learning", "Hyderabad (On-site)", "28 minutes ago", 12, "At least 6 years of experience. SQL and Excel.", { crowded: true }),
  post("3", "Business Analyst", "Fernhill Health", "Pune (Remote)", "1 hour ago", 47, "2+ years of experience. SQL, Excel and Tableau for a healthcare team.", { opened: true }),
];
const cards: [string, string, string, string, string, string, string[]][] = [
  ["281226000001", "Data Analyst", "Tidewater Logistics", "3-6 Yrs", "Bengaluru", "Delivery dashboards for a logistics team", ["SQL", "Power BI", "Python"]],
  ["150824001506", "Business Analyst", "Oakline Homes", "5-8 Yrs", "Pune", "Monthly reports for sales leads", ["Excel", "SQL"]],
  ["281226000004", "Data Entry Operator", "Larkfield Office", "0-2 Yrs", "Mumbai", "Typing records", ["Typing"]],
];
function NaukriPage() {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = list.current!;
    const style = document.createElement("style"); style.textContent = pageStyle("fonts/Allo.woff2"); document.head.append(style);
    root.prepend(bar({ ...mark(root, person, now), ready: true, showing: false, group: null, onShow: nothing, onGroup: nothing, onSettings: nothing }));
  }, []);
  return <div className="nk" ref={list}>{cards.map(([id, title, company, years, place, about, tags]) => <div key={id} data-job-id={id}>
    <h2><a className="title">{title}</a></h2><a className="comp-name">{company}</a>
    <p><span className="expwdth">{years}</span> · <span className="locWdth">{place}</span></p><p className="job-desc">{about}</p>
    <p>{tags.map((t, i) => <span key={t}>{i > 0 && " · "}<span className="tag-li">{t}</span></span>)}</p>
  </div>)}</div>;
}
const Shot = ({ title, text, children, kind }: { title: string; text: string; children: ReactNode; kind: string }) =>
  <div className={`shot ${kind}`}><div className="say"><h1>{title}</h1><p>{text}</p><small>Sample jobs and companies</small></div><div className="ui">{children}</div></div>;

const popup = (extra: object) => <Popup hasKey={false} jobs={jobs} now={now} onAction={nothing} onOpen={nothing} onRemove={nothing} onUndo={nothing}
  naukri={["Data analyst", "Business analyst"].map((role) => ({ role, url: "" }))} state={{ lastCheck: now - 3 * min, nextCheck: now + 4 * min, listed: 14, matching: 5, hideKeyNote: true }} {...extra} />;
const shots: Record<string, ReactNode> = {
  popup: <Shot kind="side" title="New jobs, scored for you" text="Checks your LinkedIn job search in a background tab, every 5 to 10 minutes during the hours you set.">{popup({})}</Shot>,
  naukri: <Shot kind="side wide" title="Scores on Naukri pages you open" text="Each job on the page gets a score and a reason. Poor fits are hidden until you ask for them."><NaukriPage /></Shot>,
  get linkedin() { return this.settings; }, // the same screen, scrolled to the notice
  settings: <Settings initial={person} onSave={async () => {}} onTest={async () => {}} onRead={async () => ({})} onSuggest={async () => ({ roles: [], years: null, by: "words" as const })} />,
};
document.documentElement.dataset.theme = "light";
createRoot(document.getElementById("root")!).render(shots[new URLSearchParams(location.search).get("shot") ?? "popup"]);
