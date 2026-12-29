# Job Watch privacy policy

Last updated: 28 December 2026

Job Watch is a browser extension that finds new jobs and scores them against your role or resume. This page covers what it stores, what it sends and who receives it.

## The short version

- Your resume text, settings and saved jobs are kept in your browser.
- The developer receives none of it. Job Watch has no server, ads or analytics.
- If you add your own Claude API key, your resume text and job details are sent to Anthropic. Without a key, nothing is sent to Anthropic.

## What is stored in your browser

- **Your profile:** the role or resume text you type or upload, years of experience, skills, and the roles and titles you want or want to skip.
- **Your settings:** your LinkedIn search link, whether you agreed to the LinkedIn notice, schedule, alert choice and Claude model.
- **Your Claude API key,** if you add one.
- **Jobs found on LinkedIn:** up to 200, with title, company, location, link, when each was posted and found, score, reasons, labels such as "Reposted", and whether you opened it. Full descriptions are not kept.
- **Job numbers already seen,** so you are not alerted twice. Each is removed by a later check once it has not been listed for 30 days.
- **Working details:** the time and result of the last check, the address of the LinkedIn tab, and the Naukri job category last used for each search.

This is kept in the browser's local extension storage and is not synced by Job Watch. Job Watch does not encrypt it, so someone with access to your computer account or browser profile may be able to read it.

## When you upload a resume

The file is read on your computer. Job Watch keeps up to 20,000 characters of its text, which may include your name and contact details if they are in the file. The file itself is not saved. You can edit the text before saving. If you have entered a Claude API key, the text is also sent to Anthropic at that point to suggest roles and skills, as described below.

## What is sent to LinkedIn

If you add a LinkedIn search link and agree to the notice beside it in Settings, Job Watch opens that search in a background tab. By default this happens every 5 to 10 minutes between 6 am and 11 pm India time. It also opens the pages of new jobs that match your titles. LinkedIn receives these visits as it would any visit from your browser, linked to the account you are signed in to.

Job Watch reads the job details on those pages. It does not send your resume or API key to LinkedIn, and does not read your LinkedIn password or cookies. You can stop this by pausing Job Watch or removing the link.

LinkedIn's terms do not allow automated access. LinkedIn may restrict accounts that use tools like this one.

## What is sent to Naukri

When you click a role in Job Watch, a Naukri search opens. Its address includes the role, how recent the jobs should be, the job category and your years of experience, if set. Your resume and API key are not sent.

On Naukri results pages you open, Job Watch reads the jobs shown and adds scores on your computer. It does not open Naukri pages by itself, and does not send what it reads to anyone.

## What is sent to Anthropic, only with your own key

If you enter a Claude API key, Job Watch sends the following directly from your browser to Anthropic:

- **To score a new LinkedIn job:** your role or resume text, your years of experience, and the job's title, company, location and description. It also sends the text at the top of the job page, which can include names LinkedIn shows there, such as a connection or recruiter.
- **To suggest roles,** when you upload a resume or click "Suggest roles": up to 20,000 characters of your role or resume text, even if you have not saved it yet.
- **With each request:** your API key, and technical details such as your IP address and browser type.

Jobs on Naukri are never sent to Anthropic. Anthropic handles this data under its own [commercial terms](https://www.anthropic.com/legal/commercial-terms) and [retention policy](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data). To stop, remove the key in Settings and save.

## Alerts

Alerts show a job's title, company, location and score through your computer's notification system, so they may appear on your screen or in its notification history.

## How your data is used

Your data is used only to find, score and show you jobs. It is not sold, used for advertising, or used to judge creditworthiness. The developer cannot see it.

Job Watch's use of information follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies), including the Limited Use requirements.

If you install Job Watch from the Chrome Web Store, Google handles information about the installation under its own privacy policy.

## Deleting your data

- Delete jobs one at a time or with "Clear all" in the popup. Their job numbers stay for a while so they do not come back.
- Clear any field in Settings, then save.
- Remove Job Watch from your browser to delete everything it stored there.

For data already sent to LinkedIn, Naukri or Anthropic, contact them.

## Changes

If this policy changes, the new version will be posted here with a new date.

## Contact

Ask a question or raise a concern on the [Job Watch issues page](https://github.com/eueer/job-watch-privacy/issues). Messages there are public, so leave out anything private.
