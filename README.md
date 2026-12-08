# StableFlow Performance

Vercel (hosting, functions, daily cron), Google Sheets (data), Apps Script (sends email), GitHub (code).

## Layout
- `public/` the web app
- `api/` one file per endpoint: auth-request, auth-verify, me, logout, x (all app actions), setup, daily
- `lib/` shared code (Google Sheets, sessions, mail, notifications, rules)
- `vercel.json` headers, the `/api/x/<action>` rewrite, and the daily cron

## Environment variables
See `.env.example`. Change them in Vercel, then redeploy.

## Daily job
Vercel calls `/api/daily` once a day around 07:00 UTC (08:00 Lagos). On the Hobby plan it can fire any time in that hour.
It sends deadline reminders and clears old login codes. It only accepts Vercel's call, which carries `CRON_SECRET`.

## Sheet tabs
Roster (plus an Access column), Settings, Cycles, Assignments, Drafts, Submissions, Goals,
Calibration, Challenges, AuthCodes, AuditLog. To create missing tabs, add `SETUP_KEY`, redeploy,
open `/api/setup?key=SETUP_KEY` once, then delete `SETUP_KEY`.

## Roles (Roster > Access)
`Admin`, `HR`, or blank (employee). Re-checked on every request.
