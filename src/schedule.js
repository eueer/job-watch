const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const IST = 330 * MIN; // UTC+5:30, no daylight saving

const istMidnight = (t) => Math.floor((t + IST) / DAY) * DAY - IST;

export function inHours(t, { startHour, endHour }) {
  const hour = (t - istMidnight(t)) / (60 * MIN);
  return hour >= startHour && hour < endHour;
}

/** Next check: a random gap from now, moved to the next opening time if that falls outside hours. */
export function nextCheckAt(now, settings, random = Math.random) {
  const { minMinutes, maxMinutes, startHour } = settings;
  const next = now + (minMinutes + random() * (maxMinutes - minMinutes)) * MIN;
  if (inHours(next, settings)) return next;
  let open = istMidnight(next) + startHour * 60 * MIN;
  if (open < next) open += DAY;
  return open + random() * 5 * MIN;
}

/** An empty link is fine too: it means LinkedIn isn't watched. */
export function isSearchUrl(value) {
  try {
    const u = new URL(value);
    return u.origin === "https://www.linkedin.com" && u.pathname.startsWith("/jobs/search");
  } catch {
    return false;
  }
}
