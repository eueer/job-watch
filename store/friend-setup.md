# Set up Job Watch on Windows

For Chrome or Edge. This version has only been tested on a Mac, so tell me if something looks wrong.

## Install

1. Right-click `job-watch-1.6.1.zip` and choose **Extract All**.
2. Move the extracted folder somewhere permanent, such as `Documents\Job Watch`. Don't delete or move it later, because the browser runs it from there.
3. Go to `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and choose the folder that has `manifest.json` directly inside it.
6. Pin Job Watch from the puzzle icon in the toolbar.

Your browser may remind you about developer mode extensions. That is expected until the store version is ready.

## Set it up

1. Click the Job Watch icon, then **Get started**.
2. Click **Upload resume** and pick a PDF, Word (.docx) or text file. You can also type the job you want and click **Suggest roles**.
3. Check the roles, skills and years it filled in, then click **Save settings**.
4. Click **Send a test alert**. If nothing shows, open Windows **Settings > System > Notifications**, allow your browser and turn off Do not disturb.

You can now open Naukri searches from the Job Watch icon. Scores appear on the results page.

## LinkedIn checks (optional)

**Read this first:** Job Watch opens your LinkedIn search in a background tab every 5 to 10 minutes, using your account. LinkedIn does not allow automated access and may restrict your account. Leave the link empty if you don't want that risk. Naukri still works.

1. Sign in to LinkedIn and search for jobs with the filters you want.
2. Copy the page address. It must start with `https://www.linkedin.com/jobs/search`.
3. Paste it into **LinkedIn search link**.
4. Read the notice that appears. If you accept the risk, tick the box and save.

The first check only notes the jobs already there. Alerts start with the next new job. Your browser must be open, and hours are in India time.

You don't need a Claude API key. If you add your own, your resume text and new LinkedIn jobs are sent to Anthropic, which bills you.

## Update

Your settings are kept if you follow these steps. Don't click **Remove** in the browser, because that deletes them.

1. Extract the new zip.
2. Open your permanent Job Watch folder and delete the files inside it, but keep the folder.
3. Copy the new files in, so `manifest.json` is directly inside, as before.
4. On the extensions page, click the reload arrow on Job Watch and check the new version number.

## When the store version is ready

1. Copy anything you want to keep from Settings. It does not carry over.
2. Install Job Watch from the store link.
3. Remove the old version, so jobs aren't checked twice.

After that, updates arrive by themselves. In Edge, allow extensions from other stores if asked.
