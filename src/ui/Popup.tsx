import { useRef, useState, type ComponentType, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight01Icon, Cancel01Icon, Clock01Icon, JobSearchIcon, PauseIcon, PlayIcon, RefreshIcon, Settings02Icon } from "@hugeicons/core-free-icons";
import { Alert } from "../arc/alert/alert";
import { Badge } from "../arc/badge/badge";
import { Button } from "../arc/button/button";
import { EmptyState } from "../arc/empty-state/empty-state";
import { Icon } from "../arc/lib/icons";
import SegmentedControl from "../arc/segmented-control/segmented-control";
import { StatusDot } from "../arc/status-dot/status-dot";
import { Tooltip } from "../arc/tooltip/tooltip";

export type Job = {
  id: string; title?: string; company?: string; location?: string; posted?: string; reason?: string; gap?: string;
  score?: number; firstSeen: number; status?: string; opened?: boolean; reposted?: boolean; crowded?: boolean; promoted?: boolean; scoredBy?: string;
};
export type State = {
  paused?: boolean; stopped?: string | null; stoppedText?: string | null; checking?: boolean; note?: string | null; claudeNote?: string | null;
  lastCheck?: number; nextCheck?: number | null; listed?: number; matching?: number; hideKeyNote?: boolean;
};
export type PopupProps = {
  state: State; jobs: Job[]; hasKey: boolean; error?: string | null; removed?: Job[]; now?: number; sort?: "new" | "best";
  naukri?: { role: string; url: string }[]; // one search per role
  setup?: boolean; // nothing to watch yet
  onNaukri?: (url: string) => void;
  onAction: (type: "checkNow" | "pause" | "resume" | "settings" | "hideKeyNote") => void;
  onOpen: (job: Job) => void; onRemove: (jobs: Job[]) => void; onUndo: () => void;
  Row?: ComponentType<RowProps>; // the design canvas swaps this to try other layouts
};
export type RowProps = { job: Job; now?: number; hasKey: boolean; onOpen: () => void; onRemove: () => void };

const zone = { timeZone: "Asia/Kolkata" } as const;
export const clock = (t: number, now = Date.now()) => {
  const time = new Date(t).toLocaleTimeString("en-IN", { ...zone, hour: "numeric", minute: "2-digit" });
  const day = (x: number) => new Date(x).toLocaleDateString("en-IN", zone);
  return day(t) === day(now) ? time : `${new Date(t).toLocaleDateString("en-IN", { ...zone, weekday: "short" })} ${time}`;
};
const name = (job: Job) => job.title || "New job";
const around = 2 * Math.PI * 17.5;
/** Match score as a ring: its length and colour both follow the score, red at 1 to green at 10. No score yet shows an empty, pulsing ring. */
export function ScoreRing({ score }: { score?: number }) {
  return <span className={`score${score == null ? " wait" : ""}`} role="img" aria-label={score == null ? "Scoring" : `Match ${score} out of 10`} style={score == null ? undefined : { "--t": (score - 1) / 9 } as CSSProperties}>
    <span className="ring"><svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
      <circle cx="20" cy="20" r="17.5" strokeOpacity=".2" />
      {score != null && <circle cx="20" cy="20" r="17.5" strokeLinecap="round" strokeDasharray={`${around * score / 10} ${around}`} transform="rotate(-90 20 20)" />}
    </svg></span>
    {score != null && <b>{score}</b>}
  </span>;
}

function Tool({ label, icon, id, onClick }: { label: string; icon: typeof PauseIcon; id?: string; onClick: () => void }) {
  return <Tooltip content={label} side="bottom"><Button id={id} variant="ghost" size="sm" iconOnly aria-label={label} onClick={onClick}><Icon icon={icon} size={18} /></Button></Tooltip>;
}

function JobRow({ job, now, hasKey, onOpen, onRemove }: RowProps) {
  const why = [job.reason, job.gap && `Gap: ${job.gap}`].filter(Boolean).join(". ");
  return <>
    <button type="button" className={`job${job.opened ? " opened" : ""}`} onClick={onOpen}>
      <ScoreRing score={job.score} />
      <span className="what">
        <strong>{name(job)}</strong>
        <span>{[job.company, job.location].filter(Boolean).join(" · ")}</span>
        {why && <span className="why">{why}</span>}
        <span className="facts">
          <span className="time"><Icon icon={Clock01Icon} size={14} />{job.posted ? `Posted ${job.posted}` : `Found ${clock(job.firstSeen, now)}`}</span>
          {job.crowded && <Badge size="sm" tone="warning">Over 100 applicants</Badge>}
          {job.reposted && <Badge size="sm">Reposted</Badge>}
          {job.promoted && <Badge size="sm">Promoted</Badge>}
          {hasKey && job.scoredBy === "keywords" && <Badge size="sm">Keyword score</Badge>}
        </span>
      </span>
    </button>
    <Button className="close" variant="ghost" size="sm" iconOnly title="Delete" aria-label={`Delete ${name(job)}`} onClick={onRemove}><Icon icon={Cancel01Icon} /></Button>
  </>;
}

export function Popup({ state, jobs, hasKey, error, removed = [], now, sort: startSort = "new", onAction, onOpen, onRemove, onUndo, Row = JobRow, naukri = [], setup = false, onNaukri }: PopupProps) {
  const [sort, setSort] = useState<string>(startSort);
  const still = useReducedMotion();
  const undo = useRef<HTMLButtonElement>(null);
  const off = Boolean(state.paused || state.stopped);
  const sorted = [...jobs].sort((a, b) => (sort === "best" ? (b.score ?? 0) - (a.score ?? 0) : 0) || b.firstSeen - a.firstSeen);
  const remove = (gone: Job[]) => { onRemove(gone); requestAnimationFrame(() => undo.current?.focus()); };

  const title = setup ? "Welcome to Job Watch" : state.stopped ? "Stopped" : state.paused ? "Paused" : state.checking ? "Checking now" : "Watching your search";
  const note = error ?? state.note ?? state.claudeNote;
  return <main className="popup">
    <header className="top">
      <div className="state">
        <StatusDot status={setup ? "offline" : state.stopped ? "busy" : state.paused ? "offline" : "online"} showLabel={false} aria-hidden="true" />
        <h1 id="status" role="status">{title}</h1>
        <div className="tools">
          {!off && !setup && <Tool id="toggle" label="Pause" icon={PauseIcon} onClick={() => onAction("pause")} />}
          <Tool id="settings" label="Settings" icon={Settings02Icon} onClick={() => onAction("settings")} />
        </div>
      </div>
      {!setup && <div className="checks">
        <div id="detail">
          <p>{state.lastCheck ? `Last check ${clock(state.lastCheck, now)}` : "No checks yet"}{!off && state.nextCheck ? `, next ${clock(state.nextCheck, now)}` : ""}</p>
          {state.listed != null && <p>{state.matching} of {state.listed} listed jobs match your titles</p>}
        </div>
        {off
          ? <Button id="toggle" size="sm" onClick={() => onAction("resume")}><Icon icon={PlayIcon} />Resume</Button>
          : <Button id="check" size="sm" variant="secondary" loading={state.checking} onClick={() => onAction("checkNow")}><Icon icon={RefreshIcon} />Check now</Button>}
      </div>}
    </header>

    {state.stopped ? <div className="notice"><Alert tone="danger" title="Checking has stopped">{state.stoppedText}</Alert></div>
      : note ? <div className="notice"><Alert tone="warning" title={note} /></div>
      : !hasKey && jobs.length > 0 && <div className={state.hideKeyNote ? undefined : "notice"}>
          <Alert open={!state.hideKeyNote} tone="info" title="Scores are based on keywords" onDismiss={() => onAction("hideKeyNote")}>
            <button type="button" className="link" onClick={() => onAction("settings")}>Add a Claude key</button> for scores that read the full posting.
          </Alert>
        </div>}

    {jobs.length ? <>
      <div className="bar" id="list">
        <h2 id="count">{jobs.length} job{jobs.length === 1 ? "" : "s"}</h2>
        <SegmentedControl label="Sort jobs" value={sort} onValueChange={setSort} options={[{ value: "new", label: "Newest" }, { value: "best", label: "Best match" }]} />
        <Button id="clear" variant="ghost" size="sm" onClick={() => remove(jobs)}>Clear all</Button>
      </div>
      <ul id="jobs" className="jobs">
        <AnimatePresence initial={false}>
          {sorted.map((job) => <motion.li key={job.id} layout={still ? false : "position"} exit={still ? undefined : { opacity: 0, x: 24 }} transition={{ duration: still ? 0 : 0.18 }}>
            <Row job={job} now={now} hasKey={hasKey} onOpen={() => onOpen(job)} onRemove={() => remove([job])} />
          </motion.li>)}
        </AnimatePresence>
      </ul>
    </> : setup ? <div id="empty"><EmptyState icon={<Icon icon={JobSearchIcon} size={20} />} title="What work do you want?"
        description="Add a role or upload your resume, and Job Watch finds the closest roles." action={<Button size="sm" onClick={() => onAction("settings")}>Get started</Button>} /></div>
    : <div id="empty"><EmptyState icon={<Icon icon={JobSearchIcon} size={20} />} title="No new jobs yet"
        description={state.lastCheck ? "New matches show up here, and you get an alert for each one." : "The first check only notes what's already listed. Alerts start with the next new job."} /></div>}

    {naukri.length > 0 && <div id="naukri" className="naukri">
      <h2>Search Naukri</h2>
      <div>{naukri.map(({ role, url }) => <Button key={role} size="sm" variant="secondary" onClick={() => onNaukri?.(url)}>{role}<Icon icon={ArrowUpRight01Icon} /></Button>)}</div>
    </div>}

    {removed.length > 0 && <div id="undo" className="undo" role="status">
      <span>{removed.length === 1 ? `Deleted ${name(removed[0])}` : `Deleted ${removed.length} jobs`}</span>
      <Button ref={undo} id="undoButton" size="sm" variant="secondary" onClick={onUndo}>Undo</Button>
    </div>}
  </main>;
}
