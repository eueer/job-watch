import test from "node:test";
import { applyResume, skillsIn, yearsWorked } from "../src/facts.js";
import assert from "node:assert/strict";
import { S } from "./person.mjs";
import { DEFAULT_SETTINGS } from "../src/defaults.js";
import { applySuggestion, firstListed, isResultsPage, knownGroup, naukriUrl, pageRole, pickGroup, roleList, suggestRoles } from "../src/naukri.js";
import { inHours, isSearchUrl, nextCheckAt } from "../src/schedule.js";
import { cleanSaved, isWantedRole, isSkippedInternship } from "../src/roles.js";
import { combine, keywordScore, yearsNeeded } from "../src/score.js";

const ist = (s) => Date.parse(`${s}+05:30`);

test("hours are 6 am to 11 pm IST", () => {
  assert.equal(inHours(ist("2026-12-24T05:59:59"), S), false);
  assert.equal(inHours(ist("2026-12-24T06:00:00"), S), true);
  assert.equal(inHours(ist("2026-12-24T22:59:59"), S), true);
  assert.equal(inHours(ist("2026-12-24T23:00:00"), S), false);
});
test("gaps are 5 to 10 minutes and never fall outside hours", () => {
  for (let i = 0; i < 5000; i++) {
    const now = ist("2026-12-24T00:00:00") + Math.random() * 86400000;
    const next = nextCheckAt(now, S);
    assert.ok(inHours(next, S));
    assert.ok(next - now >= 5 * 60000);
    if (inHours(now, S) && inHours(now + 10 * 60000, S)) assert.ok(next - now <= 10 * 60000);
  }
});
test("late evening rolls to the next morning", () => {
  assert.equal(nextCheckAt(ist("2026-12-24T22:58:00"), S, () => 0), ist("2026-12-25T06:00:00"));
  assert.equal(nextCheckAt(ist("2026-12-24T02:00:00"), S, () => 0), ist("2026-12-24T06:00:00"));
});
test("search link keeps its filters", () => {
  const u = new URL(S.searchUrl);
  assert.equal(u.searchParams.get("f_TPR"), "r86400");
  assert.equal(u.searchParams.get("geoId").split(",").length, 5);
  assert.ok(isSearchUrl(S.searchUrl));
  assert.ok(!isSearchUrl("https://example.com/jobs/search"));
});
test("only design roles count (titles from the live page)", () => {
  const yes = ["Brand & Experience Design - Product development Trainee Program (PTP)", "International Product Designer", "UX Designer, Internal Tools", "Deputy Design Head", "Senior Design Lead", "Product Designer", "Senior UX/UI Designer", "UX Researcher", ""];
  const no = ["Planview Technical Consultant", "Custom Software Engineer", "Design engineer III ( Tech Team Lead)", "CAD ENGINEER L3", "Social Media Manager", "Account Manager – Internal Communications", "Data Architect", "Sr. D&T Analyst – Marketing Technology", "Graphic Designer", "Requirements Lead", "Build Manager", "Ui/Ux intern", "Product Design Internship", "Intern - UX Designer", "Product Designer (Intern)", "UI/UX Design Interns"];
  for (const t of yes) assert.ok(isWantedRole(t, S), t);
  for (const t of no) assert.ok(!isWantedRole(t, S), t);
});
test("internships are skipped by job type too", () => {
  assert.ok(isSkippedInternship("Product Designer\nJaipur\nOn-site\nInternship\nEasy Apply", S));
  assert.ok(isSkippedInternship("Matches your job preferences, job type is Internship.", S));
  assert.ok(!isSkippedInternship("Product Designer\nJaipur\nFull-time\nRuns our internship programme", S));
  assert.ok(!isSkippedInternship("Internship", { ...S, rolesExclude: "engineer" }));
});
test("jobs saved by 1.0 are tidied", () => {
  const saved = [{ title: "Data Architect Oak Tree SoftwareBengaluru (Hybrid)Posted 3 minutes ago", company: "Oak Tree Software" }, { title: "Deputy Design Head Think Design CollaborativeBengaluru", company: "Think Design Collaborative" }];
  assert.deepEqual(cleanSaved(saved, S).map((j) => j.title), ["Deputy Design Head"]);
});
test("years needed", () => {
  assert.equal(yearsNeeded("Product Designer", "You have 2-4 years of experience in product design"), 2);
  assert.equal(yearsNeeded("Product Designer", "Minimum 6+ years of design experience"), 6);
  assert.equal(yearsNeeded("Staff Product Designer"), 8);
  assert.equal(yearsNeeded("Product Designer"), null);
});
test("scores rank sensibly and senior roles are capped", () => {
  const fit = keywordScore({ title: "Product Designer", location: "Jaipur (Hybrid)", description: "2-4 years of experience. B2B retail mobile app. Figma, design systems, usability testing, user research, prototyping, onboarding" }, S);
  const senior = keywordScore({ title: "Staff Product Designer", location: "Jaipur", description: "8+ years of experience. B2B retail. Figma, design systems, usability testing, user research, prototyping" }, S);
  const mech = keywordScore({ title: "Mechanical Design Engineer", location: "Jaipur", description: "2 years of experience" }, S);
  assert.ok(fit.score >= 9, String(fit.score));
  assert.ok(senior.score <= 4);
  assert.ok(mech.score <= 2);
  assert.equal(combine({ experience: 10, skills: 10, industry: 10, location: 10 }, 6, 3), 4);
  assert.equal(combine({ experience: 10, skills: 10, industry: 10, location: 10 }, null, 3), 10);
  assert.equal(combine({ experience: "x", skills: 99, industry: -4, location: 5 }, null, 3), 4);
});
test("each role gets its own Naukri search, in the right group", () => {
  const u = (r, s = S, g) => new URL(naukriUrl(r, s, g));
  assert.deepEqual(roleList({ roles: "UI UX designer, Product designer, ui ux designer," }), ["ui ux designer", "Product designer"]);
  assert.equal(u("UI UX designer").href, "https://www.naukri.com/ui-ux-designer-jobs?jobAge=7&glbl_qcrc=1071&experience=3");
  assert.equal(u("Product designer").searchParams.get("glbl_qcrc"), "1071");
  assert.equal(u("Product designer", { ...S, profile: "Mechanical engineer, SolidWorks, CATIA, sheet metal" }).searchParams.get("glbl_qcrc"), null);
  assert.equal(u("Pastry chef", { ...S, profile: "Pastry chef" }, { "pastry-chef": "77" }).searchParams.get("glbl_qcrc"), "77");
  assert.ok(isResultsPage(u("Product designer").href)); assert.ok(isResultsPage("https://www.naukri.com/ui-ux-designer-jobs-in-pune-2?jobAge=1"));
  assert.ok(!isResultsPage("https://www.naukri.com/job-listings-web-designer-x-noida-2-to-7-years-220424001506"));
  assert.equal(pageRole("https://www.naukri.com/ui-ux-designer-jobs-in-pune-2"), "ui-ux-designer");
});
test("the closest Naukri group is picked (labels from the live page)", () => {
  const g = (...labels) => labels.map((label, i) => ({ id: String(i), label }));
  const design = g("Architecture & Interior Design", "Other Design", "Software Development", "UI / UX");
  assert.equal(pickGroup("product-designer", design, S.profile).label, "UI / UX");
  assert.equal(pickGroup("ui-ux-designer", design, "").label, "UI / UX");
  assert.equal(pickGroup("interior-designer", design, "").label, "Architecture & Interior Design");
  const wide = g("Retail & B2C Sales", "BD / Pre Sales", "Software Development", "Quality Assurance and Testing", "Construction Engineering", "Other");
  assert.equal(pickGroup("java-developer", wide, "").label, "Software Development");
  assert.equal(pickGroup("manual-tester", wide, "").label, "Quality Assurance and Testing");
  assert.equal(pickGroup("site-engineer", wide, "").label, "Construction Engineering");
  assert.equal(pickGroup("pastry-chef", wide, ""), null);
  assert.deepEqual(knownGroup("product-designer", S.profile), { id: "1071", label: "UI / UX" }); assert.equal(knownGroup("pastry-chef", ""), null);
});
test("a role or resume becomes roles to search", () => {
  const first = (t) => suggestRoles(t).roles[0];
  assert.deepEqual(suggestRoles(S.profile), { roles: ["Product designer", "UI UX designer", "UX designer"], years: 3 });
  assert.equal(first("java developer"), "Java developer"); assert.equal(first("HR"), "HR executive"); assert.equal(first("Pastry chef"), "Pastry chef");
  assert.equal(first("Accountant with 6 years of experience in Tally, GST and audit"), "Accountant");
  assert.equal(suggestRoles("Accountant with 6 years of experience in Tally, GST and audit").years, 6);
  assert.equal(first("Data analyst. SQL, Power BI, Tableau, statistics"), "Data analyst");
  assert.equal(first("Mechanical design engineer. SolidWorks, CATIA, GD&T, sheet metal"), "Mechanical design engineer");
  assert.deepEqual(suggestRoles("").roles, []);
});
test("a suggestion refits the filters only when the work changes", () => {
  const same = applySuggestion(S, suggestRoles(S.profile));
  assert.equal(same.rolesInclude, S.rolesInclude); assert.equal(same.rolesExclude, S.rolesExclude); assert.equal(same.skills, S.skills);
  const dev = { ...S, profile: "Software engineer, 5 years of experience. Java, Spring Boot, AWS, SQL" };
  const next = applySuggestion(dev, suggestRoles(dev.profile));
  assert.equal(next.years, 5); assert.ok(isWantedRole("Senior Software Engineer", next)); assert.ok(!isWantedRole("UX Designer", next)); assert.ok(!isWantedRole("Software Engineer Intern", next));
  assert.equal(next.skills, "java, spring boot, sql, aws");
  const fresh = applySuggestion({ ...DEFAULT_SETTINGS, profile: "ui ux designer" }, suggestRoles("ui ux designer"));
  assert.ok(isWantedRole("Product Designer", fresh)); assert.ok(!isWantedRole("Junior Architect Designer", fresh));
});
test("old Naukri ids show a repost", () => {
  const now = Date.UTC(2026, 11, 28);
  assert.equal(firstListed("220424001506", now), Date.UTC(2024, 3, 22)); assert.equal(firstListed("281226902769", now), now);
  assert.equal(firstListed("991399000000", now), null);
});

const RESUME = `Asha Rao
Data analyst | Bengaluru

Work Experience
Senior Analyst, Northwind Retail
Mar 2023 – Present
- Built Power BI dashboards for store sales
Analyst, Tidewater Logistics
06/2020 - 02/2023
- Weekly SQL reports

Education
B.Sc Statistics, 2016 - 2019

Technical Skills
Languages: Python, SQL, R
Tools: Tableau, Google BigQuery, Excel

Certifications
Something, 2021`;
test("an uploaded resume gives skills, years and roles", () => {
  const now = Date.UTC(2026, 11, 28);
  assert.equal(yearsWorked(RESUME, now), 6); // June 2020 on, with college left out
  assert.equal(yearsWorked("Experience\nA 2018 - 2020\nB Jan 2019 - Dec 2020", now), 3); // overlap counts once
  assert.equal(yearsWorked("Education\n2016 - 2019", now), null);
  assert.deepEqual(skillsIn(RESUME).slice(0, 5), ["python", "sql", "tableau", "google bigquery", "excel"]);
  assert.ok(skillsIn(RESUME).includes("power bi"));
  const mine = { ...S, profile: RESUME }, r = applyResume(mine, suggestRoles(RESUME), now);
  assert.equal(r.settings.years, 6); assert.ok(r.settings.roles.startsWith("Data analyst")); assert.ok(isWantedRole("Data Analyst", r.settings)); assert.ok(!isWantedRole("UX Designer", r.settings));
  assert.ok(!r.settings.skills.includes("figma"));
  assert.equal(applyResume({ ...S, profile: "nothing useful here" }, { roles: [], years: null }, now).settings.skills, S.skills);
  assert.equal(applyResume(mine, { roles: ["Data analyst"], years: 5, skills: "sql", titles: "data", by: "claude" }, now).settings.skills, "sql");
});
