# StableFlow Performance

Vercel (hosting, functions, daily cron), Google Sheets (data), Apps Script (sends email), GitHub (code).

## Layout
- `public/` the web app (`css/app.css`, `js/*.js`)
- `api/` one file per endpoint: auth-request, auth-verify, me, logout, x (all app actions), photo (profile pictures), setup, daily
- `lib/` shared code: Google Sheets, sessions, mail, notifications, review rules, and `extra.js` (profiles, directory, company dashboard, admin console)
- `vercel.json` headers, the `/api/x/<action>` rewrite, and the daily cron

## Who sees what
- Employee: Overview, My reviews, Appraisals, Goals and tasks, My team (if they lead people), Directory, their own profile.
- HR: everything above, plus Company dashboard, HR dashboard, Cycles, People, Calibration, Challenges. HR cannot change access levels or edit an admin.
- Admin: everything HR has, plus the Admin console (access levels, activate and deactivate people, roster health checks, audit log).
Access comes from Roster > Access (`HR`, `Admin`, or blank) and is re-checked on every request.

## Profiles and pictures
- Text (phone, location, bio) lives in the `Profiles` tab. Pictures live in the `Media` tab as small JPEGs.
- Both tabs are created automatically the first time someone opens a profile.
- Pictures are cropped and resized in the browser so each fits in one Google Sheets cell (50,000 characters).
- `/api/photo` serves a picture to any signed-in person. The URL has a version number, so browsers keep it until it changes.

## Environment variables
See `.env.example`. Change them in Vercel, then redeploy.

## Daily job
Vercel calls `/api/daily` once a day around 07:00 UTC. On the Hobby plan it can fire any time in that hour.
It sends deadline reminders and clears old login codes. It only accepts Vercel's call, which carries `CRON_SECRET`.

## Mail
`lib/mail.js` posts `{ action: "relayMail", key, to, subject, html, text, name }` to your Apps Script web app (`MAIL_WEBHOOK_URL`).
Your script's `doPost` must hand `relayMail` to `relaySend()`, and `MAIL_WEBHOOK_KEY` must equal the script's `RELAY_KEY`.

## Sheet tabs
Roster (plus Access), Settings, Cycles, Assignments, Drafts, Submissions, Goals, Calibration, Challenges, AuthCodes, AuditLog, Profiles, Media.
To create the original tabs on a brand new sheet, add `SETUP_KEY`, redeploy, open `/api/setup?key=SETUP_KEY` once, then delete `SETUP_KEY`.
