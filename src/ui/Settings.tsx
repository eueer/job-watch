import { useRef, useState, type ReactNode } from "react";
import { FileUploadIcon, JobSearchIcon, Notification03Icon } from "@hugeicons/core-free-icons";
import { Alert } from "../arc/alert/alert";
import { Button } from "../arc/button/button";
import { Checkbox } from "../arc/checkbox/checkbox";
import { Icon } from "../arc/lib/icons";
import { NumberField } from "../arc/number-field/number-field";
import { PasswordField } from "../arc/password-field/password-field";
import { Select } from "../arc/select/select";
import { TagInput } from "../arc/tag-input/tag-input";
import { Textarea } from "../arc/textarea/textarea";
import { MODELS, type DEFAULT_SETTINGS } from "../defaults.js";
import { isSearchUrl } from "../schedule.js";
import { applySuggestion } from "../naukri.js";
import { applyResume } from "../facts.js";

export type SettingsValue = typeof DEFAULT_SETTINGS;
export type Suggestion = { roles: string[]; years: number | null; titles?: string; skills?: string; by: "claude" | "words"; note?: string };
const list = (text: string) => text.split(",").map((x) => x.trim()).filter(Boolean);
const hourName = (h: number) => (h === 24 ? "Midnight" : `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`);
const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: hourName(from + i) }));
const minutes = (n: number) => (n === 1 ? " minute" : " minutes");

function Group({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return <section className="group"><div><h2>{title}</h2><p className="about">{about}</p></div><div className="fields">{children}</div></section>;
}

export function Settings({ initial, onSave, onTest, onSuggest, onRead }: { initial: SettingsValue; onRead: (file: File) => Promise<{ text?: string; error?: string }>; onSuggest: (s: SettingsValue) => Promise<Suggestion>; onSave: (s: SettingsValue) => Promise<void>; onTest: () => Promise<void> }) {
  const [s, setS] = useState(initial);
  const [status, setStatus] = useState<"" | "changed" | "saving" | "saved">("");
  const [tested, setTested] = useState(false);
  const set = (patch: Partial<SettingsValue>) => { setS((old) => ({ ...old, ...patch })); setStatus("changed"); };

  const [finding, setFinding] = useState(false);
  const [found, setFound] = useState("");
  const suggest = async () => {
    setFinding(true); setFound("");
    const r = await onSuggest(s).catch(() => null);
    setFinding(false);
    if (!r?.roles?.length) return setFound(r?.note ?? "No roles found. Try naming the job you want, such as Java developer.");
    set(applySuggestion(s, r));
    setFound(`${r.note ? `${r.note} ` : ""}Check the roles, then save.`);
  };

  const picker = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState("");
  const upload = async (file?: File) => {
    if (!file) return;
    setReading(true); setRead(""); setFound("");
    const { text, error } = await onRead(file).catch(() => ({ text: undefined, error: "Couldn't read this file. Paste the text instead." }));
    if (!text) { setReading(false); return setRead(error ?? "No text found in this file."); }
    const mine = { ...s, profile: text };
    const r = await onSuggest(mine).catch(() => null);
    const result = applyResume(mine, r ?? { roles: [], years: null, by: "words" });
    const { roles, years, rolesInclude, rolesExclude, skills } = result.settings;
    set({ profile: text, roles, years, rolesInclude, rolesExclude, skills }); // only these, so anything else edited meanwhile stays
    setReading(false);
    const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
    const got = [r?.roles?.length && some(r.roles.length, "role"), result.skills && some(result.skills, "skill"), result.years != null && `${some(result.years, "year")} of experience`].filter(Boolean);
    setRead([r?.note, got.length ? `Found ${got.join(", ")}.` : "", r?.roles?.length ? "Check them below, then save." : "No roles found, so add one under Naukri."].filter(Boolean).join(" "));
  };

  const badUrl = !s.searchUrl.trim() || isSearchUrl(s.searchUrl.trim()) ? undefined : "Use a link that starts with https://www.linkedin.com/jobs/search";
  const watching = Boolean(s.searchUrl.trim());
  const problem = badUrl ? "Check the search link"
    : watching && !s.linkedinOk ? "Tick the LinkedIn box, or clear the link"
    : s.maxMinutes < s.minMinutes ? "The longest gap must be at least the shortest gap"
    : s.endHour <= s.startHour ? "The stop time must be after the start time" : null;

  const save = async () => {
    if (problem) return;
    setStatus("saving");
    await onSave({ ...s, searchUrl: s.searchUrl.trim(), linkedinOk: watching && s.linkedinOk, apiKey: s.apiKey.trim(), profile: s.profile.trim() });
    setStatus("saved");
  };

  return <main className="settings">
    <h1>Settings</h1>
    <Group title="You" about="Upload your resume, or type the job you want. It stays in this browser unless you add a Claude key.">
      <div className="upload">
        <div className="suggest">
          <Button id="upload" variant="secondary" type="button" loading={reading} onClick={() => picker.current?.click()}><Icon icon={FileUploadIcon} />Upload resume</Button>
          <p>PDF, Word or text file. Fills in your roles, skills and experience.</p>
        </div>
        <input ref={picker} id="resume" type="file" hidden accept=".pdf,.docx,.txt,.md" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; upload(file); }} />
        <p id="read" role="status">{read}</p>
      </div>
      <Textarea label="Role or resume" rows={12} value={s.profile} onChange={(e) => set({ profile: e.target.value })} />
      <NumberField label="Your experience" value={s.years} onValueChange={(v) => set({ years: v })} min={0} max={40} suffix={(n) => (n === 1 ? " year" : " years")} />
      <div className="suggest">
        <Button id="suggest" variant="secondary" type="button" loading={finding} disabled={!s.profile.trim()} onClick={suggest}><Icon icon={JobSearchIcon} />Suggest roles</Button>
        <p id="found" role="status">{found}</p>
      </div>
    </Group>
    <Group title="Naukri" about="Each role gets its own search, because Naukri finds fewer jobs when roles are combined. Open them from the popup.">
      <TagInput label="Roles to search" value={list(s.roles)} onValueChange={(v) => set({ roles: v.join(", ") })} placeholder="Add a role" description="Two or three work best. The closest Naukri group is chosen for you." />
      <Select label="Posted in" value={String(s.naukriDays)} onValueChange={(v) => set({ naukriDays: Number(v) })} options={[["1", "Last 1 day"], ["3", "Last 3 days"], ["7", "Last 7 days"], ["15", "Last 15 days"], ["30", "Last 30 days"]].map(([value, label]) => ({ value, label }))} />
    </Group>
    <Group title="Search" about="LinkedIn and Naukri mix in unrelated jobs, so only matching titles reach you.">
      <Textarea label="LinkedIn search link" placeholder="Leave empty to turn LinkedIn off" rows={3} spellCheck={false} value={s.searchUrl} error={badUrl} onChange={(e) => set({ searchUrl: e.target.value })} />
      {watching && !badUrl && <div id="notice" className="consent">
        <Alert tone="warning" title="LinkedIn doesn't allow automated checks">
          Job Watch will open this search and the pages of new jobs in a background tab, using your account, every {s.minMinutes} to {s.maxMinutes} minutes during your hours. LinkedIn may restrict your account for this.
        </Alert>
        <Checkbox id="linkedinOk" checked={s.linkedinOk} onCheckedChange={(v) => set({ linkedinOk: v === true })} label="I understand the risk. Check LinkedIn for me." />
      </div>}
      <TagInput label="Titles to include" value={list(s.rolesInclude)} onValueChange={(v) => set({ rolesInclude: v.join(", ") })} placeholder="Add a word or title" description="A job needs at least one of these. Press Enter or comma to add." />
      <TagInput label="Titles to skip" value={list(s.rolesExclude)} onValueChange={(v) => set({ rolesExclude: v.join(", ") })} placeholder="Add a word or title" description="Any of these rules a job out." />
    </Group>
    <Group title="Schedule" about="Each check happens at a random time between these limits. Hours are in IST.">
      <div className="pair">
        <NumberField label="Shortest gap" value={s.minMinutes} onValueChange={(v) => set({ minMinutes: v })} min={3} max={120} suffix={minutes} />
        <NumberField label="Longest gap" value={s.maxMinutes} onValueChange={(v) => set({ maxMinutes: v })} min={3} max={240} suffix={minutes} />
        <Select label="Start" value={String(s.startHour)} onValueChange={(v) => set({ startHour: Number(v) })} options={hours(0, 23)} />
        <Select label="Stop" value={String(s.endHour)} onValueChange={(v) => set({ endHour: Number(v) })} options={hours(1, 24)} />
      </div>
    </Group>
    <Group title="Alerts" about="When more than 8 jobs arrive at once, only those scoring 7 or more get their own alert. One more sums up the rest.">
      <Select label="Alert me about" value={String(s.minScore)} onValueChange={(v) => set({ minScore: Number(v) })}
        options={[{ value: "1", label: "Every new job" }, ...[4, 5, 6, 7, 8].map((n) => ({ value: String(n), label: `Jobs scoring ${n} or more` }))]} />
      <div className="test">
        <Button id="test" variant="secondary" type="button" onClick={async () => { await onTest(); setTested(true); }}><Icon icon={Notification03Icon} />Send a test alert</Button>
        <p role="status">{tested && "Sent. Nothing showing? In macOS System Settings, open Notifications and allow them for your browser."}</p>
      </div>
    </Group>
    <Group title="Match scoring" about="With a key, your profile and each new posting are sent to Claude. Without one, jobs get free keyword scores.">
      <PasswordField label="Claude API key" value={s.apiKey} onChange={(e) => set({ apiKey: e.target.value })} autoComplete="off" spellCheck={false} placeholder="sk-ant-…" description="Saved only in this browser." />
      <Select label="Model" value={s.model} onValueChange={(v) => set({ model: v })} options={Object.entries(MODELS).map(([value, label]) => ({ value, label: String(label) }))} />
      <TagInput label="Skills" value={list(s.skills)} onValueChange={(v) => set({ skills: v.join(", ") })} placeholder="Add a skill" description="Used for keyword scores." />
    </Group>
    <div className="save">
      <span id="message" role="status" className={problem ? "bad" : undefined}>{problem ?? (status === "changed" ? "Unsaved changes" : status === "saved" ? "Saved" : "")}</span>
      <Button id="save" loading={status === "saving"} disabled={Boolean(problem)} onClick={save}>Save settings</Button>
    </div>
  </main>;
}
