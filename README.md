# Job Watch

A Chrome extension that finds new jobs and scores each one from 1 to 10 against your resume.

- **LinkedIn:** checks one job search in a background tab, alerts you to new jobs and scores them.
- **Naukri:** opens one search per role when you click, then scores the jobs on the page you are viewing.
- **Scoring:** works free on your computer. Add your own Claude API key for a closer read of each LinkedIn job.
- **Private:** no server, ads or analytics. See the [privacy policy](https://eueer.github.io/job-watch-privacy/).

![The Job Watch popup with three scored sample jobs](store/images/screenshot-1-popup.png)

> [!WARNING]
> LinkedIn does not allow automated access or extensions that automate activity, and may restrict accounts that use them. LinkedIn checks are off until you add a search link and accept a notice. Naukri works without them.

Job Watch is an independent project, not made or endorsed by LinkedIn, Naukri or Anthropic.

## Install

You don't need to build anything.

1. Download `job-watch-1.6.1.zip` from [Releases](https://github.com/eueer/job-watch/releases) and unzip it somewhere permanent. If you downloaded or cloned this repository instead, use its `extension` folder.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder with `manifest.json` directly inside.
4. Click the Job Watch icon, then **Get started**. Upload a resume or type a role, check what it filled in, and save.

It needs Chrome 120 or later. It has been tested on a Mac in Brave, but not fully on Windows. The [Windows guide](store/friend-setup.md) covers alerts and updates.

## Build and test

You need Node.js 22.13 or later.

```bash
npm install
npm run build          # writes extension/
npm test               # unit tests, no browser
npm run test:browser   # end-to-end tests in a throwaway profile
```

The browser tests use local stand-ins for LinkedIn, Naukri and Claude, so they never touch the real sites. They need macOS (for `textutil`), `openssl`, and Brave in Applications. Set `BROWSER_PATH` to use another Chromium browser.

---

# Guide for Claude and other coding agents

This section should let you make a change without reading the whole codebase. `CLAUDE.md` loads it automatically in Claude Code.

## The idea in one minute

Manifest V3, plain JavaScript for logic, React and TypeScript for UI, bundled by esbuild. There is no backend. Four parts talk through `chrome.storage.local` and `chrome.runtime.sendMessage`:

| Part | Runs in | Entry | Job |
|---|---|---|---|
| Background | Service worker | `src/background.js` | Schedules checks, drives the LinkedIn tab, scores, alerts |
| Popup | Extension page | `src/popup.tsx` | Shows jobs and status, opens Naukri searches |
| Settings | Extension page | `src/options.tsx` | Edits settings, reads resumes |
| Naukri script | Every `www.naukri.com` page | `src/naukri-page.js` | Scores the cards already on a results page |

The background never relies on memory for important state, because Chrome can stop it at any time. Jobs, settings and progress are read from storage.

## File map

| File | What it holds |
|---|---|
| `src/defaults.js` | Every setting and its default, and the list of Claude models |
| `src/background.js` | Checking, queue, alerts, message handlers |
| `src/page.js` | Functions injected into LinkedIn to read search and job pages |
| `src/schedule.js` | Random gaps, active hours, search link validation |
| `src/roles.js` | Title filters: `isWantedRole`, `isSkippedInternship`, `hasWord` |
| `src/score.js` | Free keyword scoring, and `combine`, which both scorers use |
| `src/claude.js` | Claude scoring, role suggestions and error messages |
| `src/families.js` | 20 kinds of work with search words, roles, titles, skills and some Naukri codes |
| `src/naukri.js` | Naukri links, category choice, role suggestions without AI |
| `src/naukri-page.js` | Card reading, score rings and the bar on Naukri |
| `src/resume.js` | PDF, Word and text files to plain text. Loaded only on upload |
| `src/facts.js` | Skills and years from resume text, and `applyResume` |
| `src/ui/` | `Popup.tsx`, `Settings.tsx` and `ui.css`. Data and callbacks come in as props |
| `src/arc/` | Copied [UIarc](https://uiarc.dev) components. Avoid editing them |
| `static/` | Manifest, HTML pages, theme script and font. Copied as is |
| `scripts/build.mjs` | Bundles everything and draws the icons |
| `extension/` | Build output, committed so people can install without Node |
| `design/` | Renders the UI states with sample data (`npm run design`) |
| `store/` | Store images, privacy policy and Windows guide |
| `test/` | `unit.test.mjs`, `browser.mjs` (parts: `naukri`, `scoring`, `limits`) and `person.mjs` |

## How a LinkedIn check works

1. `scheduleNext` sets a `check` alarm at a random time between `minMinutes` and `maxMinutes`, moved into active hours (India time).
2. The alarm runs `scheduledCheck`. It books the next check first, so a crash can't end the watch, then calls `run`. Only one run happens at a time.
3. `check` opens the search in one reused background tab. If the user is looking at that tab, it waits a minute, up to three times.
4. `load` injects `readSearchPage` every 1.5 seconds until two reads in a row find the same number of jobs. It uses `performance.timeOrigin` to ignore results from the previous page.
5. **The first check of a search only records what is already listed.** Alerts start with the next new job.
6. New jobs with a wanted title are saved as `pending`. All listed ids go into `seen`.
7. `processQueue` opens up to 5 job pages per run, reads each one, scores it and alerts. A `queue` alarm handles the rest a minute later.
8. If more than 8 jobs arrive at once, only those scoring 7 or more get their own alert, plus one summary.

**Stopping:** a 403, 429 or 999 response, a security check or a sign-in page calls `stop`. It clears the check alarm and waits for the user to press Resume. It never tries to get around the block.

## How Naukri works

1. The popup builds one link per role with `naukriUrl`: role, days, category code (`glbl_qcrc`) and years.
2. On a results page, `naukri-page.js` reads each `[data-job-id]` card, scores it with `keywordScore`, and hides unwanted titles, internships and scores under 5.
3. If the search has no category, the page asks the background for Naukri's list (`naukriGroups`). That list lives in React's internal props, so it is read in the page's `MAIN` world.
4. The category used for each role is remembered in `naukriGroups` storage.

A `MutationObserver` redraws when Naukri swaps cards. Cards are reused between pages, so each is keyed by id and title.

## Scoring

Both scorers rate four factors from 1 to 10, then call `combine`:

| Factor | Weight |
|---|---|
| Experience | 35% |
| Skills | 30% |
| Industry | 20% |
| Location | 15% |

- A job asking for at least 3 years more than the person has can't score over 4.
- With keyword scoring, an unwanted title can't score over 2.
- Claude scores only LinkedIn jobs, and only with a key. If it fails, the keyword score is used and the popup says why.
- Claude's replies use a JSON schema. The prompt says the posting is untrusted text.

## Resume upload

`Settings.tsx` calls `readResume(file)`, then the background's `suggestRoles`, then `applyResume`. Nothing is stored until the user saves.

- PDF uses Mozilla's PDF.js with a packaged worker. Word files are unzipped with `DecompressionStream`, with no library.
- Limits: 10 MB, 15 PDF pages and 20,000 characters. Scans and old `.doc` files get a clear error.
- Without a key, skills come from a Skills section plus known skill words. Years come from a stated total, or from the dates under Experience.
- With a key, the resume text goes to Claude as soon as it is uploaded.

## Storage

Everything is in `chrome.storage.local`, except `watchTabId`, which is in `chrome.storage.session`.

| Key | Contents |
|---|---|
| `settings` | Merged over `DEFAULT_SETTINGS` when read. Lists are comma-separated strings |
| `jobs` | Up to 200 found jobs, newest first. `status` is `pending` or `done` |
| `seen` | Job id to the time it was last listed. Dropped after 30 days |
| `state` | `paused`, `stopped`, `checking`, `lastCheck`, `nextCheck`, `baseline`, `misses`, notes and counts |
| `naukriGroups` | Role slug to Naukri category code |
| `tabUrl` | Address of the LinkedIn tab, to find it after a restart |
| `hideKeyNote` | Whether the "add a key" note was dismissed |

Use `locked`, `patchState` or `patchJob` for read-then-write updates in the background. Without them, two updates can overwrite each other.

## Messages to the background

`checkNow`, `pause`, `resume`, `settingsChanged`, `open {id}`, `remove {ids}`, `restore {jobs}`, `settings`, `suggestRoles {settings}`, `naukriGroups`, `testAlert`.

Handlers are in the `actions` object. A handler returns an object or nothing, and a thrown error reaches the caller as `{ error }`.

## Rules to keep

1. **Never load Naukri pages automatically.** Only open them on a click.
2. **Never work around a LinkedIn block,** CAPTCHA or sign-in page. Stop and tell the user.
3. **Keep the LinkedIn notice.** Settings won't save a link until `linkedinOk` is ticked.
4. **One role per Naukri search.** Combined searches return fewer jobs.
5. **No personal defaults.** A new install starts blank and must work for any kind of work, not just design.
6. **Send data to Anthropic only with the user's own key.** Never send Naukri jobs.
7. **No remote code.** Everything must be in the package for the Chrome Web Store.
8. **Skip internships by default,** including ones that only say so in the description.

## Common changes

| To do this | Change this |
|---|---|
| Add a setting | `defaults.js`, a field in `Settings.tsx`, then wherever it is used |
| Support another kind of work | Add a line to `families.js` and a case to the unit tests |
| Fix LinkedIn after a page change | Selectors in `page.js`, then add the layout to `card()` in `test/browser.mjs` |
| Fix Naukri after a page change | `readCard` in `naukri-page.js` and `readGroups` in `background.js` |
| Change score weights | `WEIGHTS` in `score.js` |
| Change what Claude is told | `SYSTEM` and `SCHEMA` in `claude.js` |
| Add a background action | The `actions` object in `background.js` |
| Add a Claude model | `MODELS` in `defaults.js` |

## Things that trip people up

- Functions in `page.js`, and `readGroups` in `background.js`, are injected into pages. They can't use imports or outside variables.
- LinkedIn has several page layouts. The browser tests cover three.
- Text in a background tab can arrive as one long line, so card paragraphs are read one at a time.
- The LinkedIn tab is not pinned on purpose, because some browsers hold pinned tabs at one address.
- Clicking **Remove** on the extension deletes all its settings. Reload it instead.
- An unpacked copy and a store copy have different ids, so settings don't carry over.

## Known limits

- LinkedIn or Naukri can change their pages at any time and break reading. After three LinkedIn checks in a row that can't read any jobs, Job Watch alerts the user.
- Active hours are always in India time.
- City names and Naukri support are India-focused.
- `background.js` is large because it bundles Anthropic's full SDK.
- The Claude scoring schema still says "type of design work" for the skills factor, left from the first version.

## Licence

[MIT](LICENSE). Copy it, change it and share it. Included components, libraries and the font keep [their own licences](THIRD-PARTY-NOTICES.md).
