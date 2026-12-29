import { createRoot } from "react-dom/client";
import "./ui/ui.css";
import { DEFAULT_SETTINGS } from "./defaults.js";
import { Settings } from "./ui/Settings";

const { settings } = await chrome.storage.local.get("settings");
createRoot(document.getElementById("root")!).render(<Settings
  initial={{ ...DEFAULT_SETTINGS, ...(settings as object) }}
  onSave={async (next) => { await chrome.storage.local.set({ settings: next }); await chrome.runtime.sendMessage({ type: "settingsChanged" }); }}
  onSuggest={(settings) => chrome.runtime.sendMessage({ type: "suggestRoles", settings })}
  onRead={async (file) => (await import("./resume.js")).readResume(file)}
  onTest={() => chrome.runtime.sendMessage({ type: "testAlert" })}
/>);
