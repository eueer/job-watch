// Picks skills and years out of a resume, on this computer.
import { FAMILIES } from "./families.js";
import { applySuggestion, yearsIn } from "./naukri.js";
import { hasWord, words } from "./roles.js";

const HEADINGS = "(?:professional |personal |career )?summary|profile|about(?: me)?|objective|(?:(?:work|professional|relevant) )?experience|employment(?: history)?|work history|career history|education|academics?|qualifications?|(?:(?:personal|key|selected|academic) )?projects?|(?:(?:technical|key|core|professional|relevant|soft) )?skills?(?: (?:and|&) (?:tools|expertise|technologies))?|tools(?: (?:and|&) technologies)?|core competenc(?:y|ies)|certifications?|courses|awards?|achievements?|languages?|interests|hobbies|references|volunteering|publications";
const heading = new RegExp(`^(?:${HEADINGS})\\s*:?$`, "i");

/** The text under headings that match, up to the next heading. */
function section(text, wanted) {
  let on = false;
  return text.split("\n").filter((line) => {
    const l = line.replace(/[^\p{L}\p{N}&: ]/gu, "").trim();
    if (heading.test(l)) { on = wanted.test(l); return false; }
    return on;
  }).join("\n");
}

/** Skills listed under a Skills heading, then well-known ones named anywhere else. One or two letters ("R", "Go") would match inside other words, so they are left out. */
export function skillsIn(text) {
  const listed = section(text, /skill|tools|competenc/i).split(/[,;|•·●▪\n]|\s[-–—]\s/)
    .map((s) => s.replace(/^[^:]{1,40}:\s*/, "").replace(/^[-–—*\s]+|[.\s]+$/g, "").replace(/^and\s+/i, "").toLowerCase())
    .filter((s) => s.length > 2 && s.length <= 30 && s.split(" ").length <= 4 && /[a-z]/.test(s));
  const lower = text.toLowerCase();
  const known = [...new Set(FAMILIES.flatMap((f) => words(f.skills)))].filter((s) => hasWord(lower, s));
  return [...new Set([...listed, ...known])].slice(0, 20);
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DATE = "(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,? ?'?|(\\d{1,2})/)?((?:19|20)\\d\\d)";
/** Full years worked, from the dates under Experience. Overlapping jobs count once. */
export function yearsWorked(text, now = Date.now()) {
  const today = new Date(now), end = today.getFullYear() * 12 + today.getMonth() + 1;
  const at = (name, number, year, last) => year * 12 + (name ? MONTHS.indexOf(name.toLowerCase()) : number ? Math.min(12, number) - 1 : last ? 11 : 0) + (last ? 1 : 0);
  const spans = [...section(text, /experience|employment|work history|career history/i).matchAll(new RegExp(`${DATE}\\s*(?:-|–|—|to|until)\\s*(?:(present|current|now|today|date|till date|ongoing)|${DATE})`, "gi"))]
    .map((m) => [at(m[1], +m[2], +m[3]), Math.min(end, m[4] ? end : m[5] || m[6] ? at(m[5], +m[6], +m[7], true) : +m[7] * 12)])
    .filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let months = 0, reached = 0;
  for (const [a, b] of spans) { months += Math.max(0, b - Math.max(a, reached)); reached = Math.max(reached, b); }
  return months ? Math.floor(months / 12) : null;
}

/** Fills the settings from an uploaded resume. Unlike a typed role, it always refreshes skills and experience. */
export function applyResume(settings, suggestion, now = Date.now()) {
  const years = suggestion.by === "claude" && suggestion.years != null ? suggestion.years : yearsIn(settings.profile) ?? yearsWorked(settings.profile, now);
  const skills = suggestion.skills || skillsIn(settings.profile).join(", ");
  const next = applySuggestion(settings, { ...suggestion, years });
  return { settings: { ...next, years: years ?? settings.years, skills: skills || next.skills }, years, skills: words(skills).length };
}
