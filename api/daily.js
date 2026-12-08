import { readTab, appendRow, replaceRows } from "../lib/google.js";
import { recipients, sendBatch } from "../lib/notify.js";
import { sendMail } from "../lib/mail.js";

// Vercel calls this once a day (see vercel.json). Hobby runs it any time within the 07:00 UTC hour.
// It only accepts Vercel's own call, which carries CRON_SECRET.

async function handle(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  try {
    const log = (await readTab("AuditLog", { fresh: true })).rows;
    const done = (a, d) => log.some((r) => r.Action === a && r.Detail === d);
    const open = (await readTab("Cycles", { fresh: true })).rows.find((c) => c.Status === "Open");
    if (open && open.Deadline) {
      const q = String(open.Quarter);
      const left = Math.ceil((Date.parse(`${open.Deadline}T23:59:59Z`) - Date.now()) / 86400000);
      if ([7, 3, 1, 0].includes(left) && !done("auto-reminder", `${q}:${left}`)) {
        const list = await recipients("reminder", q, open.Deadline);
        await sendBatch(list);
        await appendRow("AuditLog", { Time: new Date().toISOString(), Actor: "system", Action: "auto-reminder", Detail: `${q}:${left}` });
      }
      if (left < 0 && !done("overdue-notice", q)) {
        const pending = (await recipients("reminder", q, open.Deadline)).length;
        await sendMail({ to: process.env.PC_EMAIL || process.env.SMTP_USER, subject: `${q} deadline passed, ${pending} people still pending`,
          preheader: "Close the cycle or extend the deadline.", title: "The review deadline has passed",
          bodyHtml: `<p style="font-size:15px;line-height:1.6">${pending} people still have reviews to finish for ${q}. Open the app to extend the deadline or close the cycle.</p>` });
        await appendRow("AuditLog", { Time: new Date().toISOString(), Actor: "system", Action: "overdue-notice", Detail: q });
      }
    }
    // tidy login codes older than 2 days
    const codes = await readTab("AuthCodes", { fresh: true });
    const keep = codes.rows.filter((r) => Date.now() - Date.parse(r.CreatedAt) < 2 * 86400000);
    if (keep.length !== codes.rows.length) await replaceRows("AuthCodes", keep);
  } catch (e) { console.error("daily failed:", e.message); return new Response("failed", { status: 500 }); }
  return new Response("ok");
}

export default { fetch: handle };
