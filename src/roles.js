export const words = (list) => (list ?? "").split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
export const hasWord = (title, word) => new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(title);

/** LinkedIn pads short result lists with unrelated jobs, so only titles for the wanted roles count. */
export function isWantedRole(title, { rolesInclude, rolesExclude }) {
  const t = (title ?? "").toLowerCase();
  if (!t) return true; // unread title: let the job page decide
  const include = words(rolesInclude);
  return (!include.length || include.some((w) => hasWord(t, w))) && !words(rolesExclude).some((w) => hasWord(t, w));
}

/** Some internships only say so in the job type on their own page. Skipped while "internship" is a title to skip. */
export function isSkippedInternship(header, { rolesExclude }) {
  return words(rolesExclude).includes("internship") && /^\s*internship\s*$|job type is internship\b/im.test(header ?? "");
}

/** Tidies jobs saved by version 1.0: jumbled titles and unrelated roles. */
export function cleanSaved(jobs, settings) {
  return jobs
    .map((j) => {
      const at = j.company ? (j.title ?? "").indexOf(j.company) : -1;
      return at > 3 ? { ...j, title: j.title.slice(0, at).trim() } : j;
    })
    .filter((j) => isWantedRole(j.title, settings));
}
