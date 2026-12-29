import { isWantedRole } from "./roles.js";

export const WEIGHTS = { experience: 0.35, skills: 0.3, industry: 0.2, location: 0.15 };

const clamp = (n) => Math.min(10, Math.max(1, Math.round(n)));

/** Combines the four factor scores. Roles far above the person's experience cannot pass 4. */
export function combine(factors, minYears, years) {
  let total = 0;
  for (const [k, w] of Object.entries(WEIGHTS)) total += clamp(Number(factors[k]) || 1) * w;
  const score = clamp(total);
  return minYears != null && minYears >= years + 3 ? Math.min(score, 4) : score;
}

/** Years the posting asks for (the largest minimum it mentions), or an estimate from the title. */
export function yearsNeeded(title, description = "") {
  const found = [...description.matchAll(/(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|—|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)\b(?!\s*(?:old|ago))/gi)]
    .filter((m) => /experience|design|exp\b|working|industry|background/i.test(description.slice(Math.max(0, m.index - 60), m.index + 110)))
    .map((m) => Number(m[1]))
    .filter((n) => n > 0 && n <= 15);
  if (found.length) return Math.max(...found);
  if (/\b(staff|principal|director|head|vp|vice president|manager|deputy)\b/i.test(title)) return 8;
  if (/\blead\b/i.test(title)) return 6;
  if (/\b(senior|sr)\b/i.test(title)) return 5;
  if (/\b(intern|internship|junior|jr|associate|trainee)\b/i.test(title)) return 1;
  return null;
}

const INDUSTRIES = ["saas", "b2c", "b2b", "consumer", "subscription", "3d", "interior", "startup", "mobile app", "fintech", "banking", "insurance", "healthcare", "pharma", "edtech", "e-commerce", "ecommerce", "retail", "logistics", "travel", "gaming", "media", "hospitality", "telecom", "automotive", "manufacturing", "real estate"];
const homeCity = (profile) => profile.match(/\bbased in ([a-z]+)/i)?.[1]?.toLowerCase() ?? profile.toLowerCase().match(/\b(pune|mumbai|bengaluru|bangalore|delhi|gurugram|gurgaon|noida|hyderabad|chennai|kolkata|ahmedabad|jaipur|kochi|indore)\b/)?.[1];

/** Free scoring with no AI, also used whenever Claude can't be reached. */
export function keywordScore(job, settings) {
  const text = `${job.title} ${job.header ?? ""} ${job.description ?? ""}`.toLowerCase();
  const need = job.minYears ?? yearsNeeded(job.title, job.description);
  const profile = (settings.profile ?? "").toLowerCase(), city = homeCity(settings.profile ?? "");
  const gap = need == null ? 0 : need - settings.years;
  const experience = need == null ? 7 : gap <= -2 ? 7 : gap <= 0 ? 10 : gap === 1 ? 8 : gap === 2 ? 6 : gap <= 4 ? 3 : 1;

  const skills = settings.skills.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  const hits = skills.filter((s) => text.includes(s));
  const industryHits = INDUSTRIES.filter((w) => profile.includes(w) && text.includes(w));
  const place = `${job.location} ${job.header ?? ""}`.toLowerCase();

  const factors = {
    experience,
    skills: job.short ? 5 + hits.length * 1.5 : job.description ? 3 + hits.length * 1.2 : 6,
    industry: job.description ? 4 + industryHits.length * 2 : 5,
    location: /remote/.test(place) || (city && place.includes(city)) ? 10 : 8,
  };
  let score = combine(factors, need, settings.years);
  if (!isWantedRole(job.title, settings)) score = Math.min(score, 2);

  return {
    score,
    scoredBy: "keywords",
    reason: hits.length ? `Mentions ${hits.slice(0, 3).join(", ")}` : job.description ? "None of your listed skills are mentioned" : "Judged on the title and location",
    gap: gap > 0 ? `Asks for about ${need} years` : "",
  };
}
