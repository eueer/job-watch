// A made-up designer, so the tests don't depend on anyone's real settings.
import { DEFAULT_SETTINGS } from "../src/defaults.js";
import { FAMILIES } from "../src/families.js";
const ux = FAMILIES.find((f) => f.id === "ux");
export const S = {
  ...DEFAULT_SETTINGS,
  searchUrl: "https://www.linkedin.com/jobs/search-results/?keywords=Product%20Designer&geoId=100000001%2C100000002%2C100000003%2C100000004%2C100000005&f_TPR=r86400",
  roles: "UI UX designer, Product designer", years: 3,
  rolesInclude: ux.titles, rolesExclude: `${ux.skip}, ${DEFAULT_SETTINGS.rolesExclude}`, skills: `${ux.skills}, onboarding`,
  profile: "Product designer with 3 years of experience in B2B retail and web, based in Jaipur.\nBuilt a design system in Figma. Usability testing, information architecture. Worked on a stock tracking tool and a mobile app.",
};
