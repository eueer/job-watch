import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./ui/ui.css";
import { DEFAULT_SETTINGS } from "./defaults.js";
import { naukriUrl, roleList } from "./naukri.js";
import { Popup, type Job, type State } from "./ui/Popup";

if (location.search === "?tab") document.body.classList.add("wide");
type Saved = { state?: State; jobs?: Job[]; settings?: Partial<typeof DEFAULT_SETTINGS>; naukriGroups?: Record<string, string>; hideKeyNote?: boolean };

function App() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Job[]>([]);
  useEffect(() => {
    const read = () => chrome.storage.local.get(["state", "jobs", "settings", "hideKeyNote", "naukriGroups"]).then(setSaved as never);
    chrome.storage.onChanged.addListener(read);
    read();
    return () => chrome.storage.onChanged.removeListener(read);
  }, []);
  const send = async (type: string, extra = {}) => setError((await chrome.runtime.sendMessage({ type, ...extra }))?.error ?? null);
  if (!saved) return null;
  const settings = { ...DEFAULT_SETTINGS, ...saved.settings }, roles = roleList(settings) as string[];
  return <Popup
    setup={!settings.searchUrl && !roles.length} naukri={roles.map((role) => ({ role, url: naukriUrl(role, settings, saved.naukriGroups) }))} onNaukri={(url) => chrome.tabs.create({ url })}
    state={{ ...saved.state, hideKeyNote: saved.hideKeyNote }} jobs={saved.jobs ?? []} hasKey={Boolean(saved.settings?.apiKey)} error={error} removed={removed}
    onAction={(type) => type === "settings" ? chrome.runtime.openOptionsPage() : type === "hideKeyNote" ? chrome.storage.local.set({ hideKeyNote: true }) : send(type)}
    onOpen={(job) => send("open", { id: job.id })}
    onRemove={async (jobs) => { await send("remove", { ids: jobs.map((j) => j.id) }); setRemoved(jobs); }}
    onUndo={async () => { await send("restore", { jobs: removed }); setRemoved([]); }}
  />;
}
createRoot(document.getElementById("root")!).render(<App />);
