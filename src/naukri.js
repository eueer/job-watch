import { FAMILIES } from "./families.js";
import { hasWord, isWantedRole, words } from "./roles.js";

const hits = (family, text) => (text.match(family.find) ?? []).length;
export const slug = (role) => role.toLowerCase().replace(/\+\+/g, " plus plus").replace(/#/g, " sharp").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const roleList = (settings) => [...new Map((settings.roles ?? "").split(",").map((r) => r.trim()).filter(Boolean).map((r) => [slug(r), r])).values()];

/** The kind of work a role belongs to. "Product designer" is UX or mechanical, so the profile settles it. */
export function familyOf(role, profile = "") {
  const fits = FAMILIES.filter((x) => hits(x, role) || x.roles.some((r) => slug(r) === slug(role)));
  return fits.sort((a, b) => hits(b, profile) - hits(a, profile) || hits(b, role) - hits(a, role))[0] ?? null;
}

/** One search per role: Naukri finds fewer jobs when two roles share a search. */
export function naukriUrl(role, settings, groups = {}) {
  const u = new URL(`https://www.naukri.com/${slug(role)}-jobs`);
  u.searchParams.set("jobAge", String(settings.naukriDays));
  const code = groups[slug(role)] ?? familyOf(role, settings.profile)?.code;
  if (code) u.searchParams.set("glbl_qcrc", code);
  if (settings.years > 0) u.searchParams.set("experience", String(settings.years));
  return u.href;
}

export function isResultsPage(href) {
  const u = new URL(href);
  return u.hostname === "www.naukri.com" && /^\/[a-z0-9-]+-jobs(-in-[a-z0-9-]+)?(-\d+)?$/.test(u.pathname);
}
/** "/ui-ux-designer-jobs-in-pune-2" is a search for "ui-ux-designer". */
export const pageRole = (href) => new URL(href).pathname.slice(1).replace(/-jobs(-in-[a-z0-9-]+)?(-\d+)?$/, "");

/** Picks the group that fits a role from the ones Naukri lists for that search, or null when none clearly does. */
export function pickGroup(role, groups, profile) {
  const named = role.replace(/-/g, " "), family = familyOf(named, profile);
  if (family) return groups.find((g) => family.group.test(g.label)) ?? null;
  const skip = new Set(["and", "other", "the", "of", "executive", "manager", "engineer", "senior", "junior"]);
  const parts = (t) => t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !skip.has(w)).map((w) => w.slice(0, 6));
  const mine = parts(named);
  const best = groups.map((g) => ({ g, n: parts(g.label).filter((w) => mine.includes(w)).length })).sort((a, b) => b.n - a.n)[0];
  return best?.n ? best.g : null;
}

/** The group for a role when Naukri's page doesn't list its groups. */
export function knownGroup(role, profile) {
  const family = familyOf(role.replace(/-/g, " "), profile);
  return family?.code ? { id: family.code, label: family.label } : null;
}

/** Years of experience a resume states, or null. */
export function yearsIn(text) {
  const found = [...text.matchAll(/(\d{1,2})(?:\.\d)?\s*\+?\s*(?:years?|yrs?)\b(?!\s*old)/gi)]
    .filter((m) => /experience|exp\b/i.test(text.slice(Math.max(0, m.index - 30), m.index + 60))).map((m) => Number(m[1])).filter((n) => n <= 45);
  return found.length ? Math.max(...found) : null;
}

/** Closest roles for a role name or a whole resume, worked out on this computer. */
export function suggestRoles(profile) {
  const text = profile.slice(0, 20_000), top = text.slice(0, 300);
  const ranked = FAMILIES.map((x) => ({ x, n: hits(x, text) + 3 * hits(x, top) })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  if (!ranked.length) {
    const typed = text.trim(); // a role that isn't in the list is searched as typed
    return { roles: typed && typed.length <= 60 && !/[\n.]/.test(typed) ? [typed] : [], years: null };
  }
  const chosen = ranked.filter((r, i) => i === 0 || (i === 1 && r.n >= ranked[0].n * 0.7));
  const mentions = (role) => text.toLowerCase().split(role.toLowerCase()).length - 1;
  const roles = chosen.flatMap(({ x }, i) => x.roles.map((r, k) => ({ r, k, n: mentions(r) })).sort((a, b) => b.n - a.n || a.k - b.k).slice(0, i ? 1 : 3).map((o) => o.r));
  return { roles, years: yearsIn(text) };
}

/** Fills the settings from a suggestion. Lists the person already tuned stay as they are while they still fit the roles. */
/** @param {any} settings @param {any} suggestion */
export function applySuggestion(settings, suggestion) {
  const { roles, years, titles, skills } = suggestion;
  if (!roles.length) return settings;
  const next = { ...settings, roles: roles.join(", "), years: years ?? settings.years };
  if (words(settings.rolesInclude).length && roles.some((r) => isWantedRole(r, settings))) return next;
  const families = [...new Set(roles.map((r) => familyOf(r, settings.profile)).filter(Boolean))];
  const join = (key) => families.map((x) => x[key]).filter(Boolean).join(", ");
  const skip = [...new Set([...words(settings.rolesExclude), ...words(join("skip"))])].filter((w) => !roles.some((r) => hasWord(r.toLowerCase(), w)));
  const known = words(join("skills")), named = known.filter((w) => settings.profile.toLowerCase().includes(w));
  return { ...next, rolesInclude: titles || join("titles") || roles.join(", ").toLowerCase(), rolesExclude: skip.join(", "), skills: skills || (named.length > 2 ? named : known).join(", ") };
}

/** Naukri ids end in digits after the day a job was first listed (DDMMYY), so an old one marked "Today" was reposted. */
export function firstListed(id, now = Date.now()) {
  const [, d, m, y] = id.match(/^(\d\d)(\d\d)(\d\d)\d{6}$/) ?? [];
  if (!d || +m < 1 || +m > 12 || +d < 1 || +d > 31) return null;
  const t = Date.UTC(2000 + +y, m - 1, +d);
  return t <= now && t > Date.UTC(2015, 0) ? t : null;
}
