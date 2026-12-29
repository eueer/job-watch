// What a new install starts with. Everything personal is typed in Settings and stays in that browser.
export const DEFAULT_SETTINGS = {
  searchUrl: "", // LinkedIn; empty turns its checks off
  linkedinOk: false, // agreed to the notice about background checks; a link can't be saved without it
  roles: "", // searched on Naukri, one search each
  naukriDays: 7, // one day in one group is often empty
  rolesInclude: "",
  rolesExclude: "intern, interns, internship, internships",
  minMinutes: 5,
  maxMinutes: 10,
  startHour: 6, // IST
  endHour: 23, // IST, exclusive
  minScore: 1,
  model: "claude-opus-5-6",
  apiKey: "",
  years: 0,
  skills: "",
  profile: "",
};

export const MODELS = {
  "claude-opus-5-6": "Opus 5.6",
  "claude-sonnet-5-6": "Sonnet 5.6",
  "claude-haiku-5-5": "Haiku 5.5",
};
