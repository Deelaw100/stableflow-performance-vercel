import { sendMail, esc } from "./mail.js";
import { readTab } from "./google.js";
import { getRoster } from "./session.js";
import { lower } from "./logic.js";

const site = () => (process.env.APP_URL || "").replace(/\/$/, "");
const btn = (path, label) => `<p style="margin:24px 0 0"><a href="${site()}/${path}" style="background:#4f5bff;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:12px;display:inline-block">${esc(label)}</a></p>`;
const p = (t) => `<p style="font-size:15px;line-height:1.6;margin:0 0 12px;color:#3a3d57">${t}</p>`;
export const fmtDate = (d) => {
  const t = Date.parse(d); if (!t) return d || "";
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};
const first = (n) => String(n).split(" ")[0];
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

export const mails = {
  open: (name, q, n, deadline) => ({
    subject: `Your ${q} reviews are open`,
    preheader: `You have ${plural(n, "review")} to finish by ${fmtDate(deadline)}. Each takes about 6 minutes.`,
    title: `Hi ${first(name)}, your ${q} reviews are open`,
    bodyHtml: p(`You have <strong>${plural(n, "review")}</strong> to complete by <strong>${esc(fmtDate(deadline))}</strong>.`) +
      p("Your answers save as you go, so you can stop and pick up later on any device. Peer and report feedback is anonymous.") + btn("#/reviews", "Start my reviews")
  }),
  reminder: (name, q, n, deadline) => ({
    subject: `${plural(n, "review")} still waiting. Due ${fmtDate(deadline)}`,
    preheader: "Your answers save as you go, so you can finish in pieces.",
    title: `Hi ${first(name)}, a quick nudge`,
    bodyHtml: p(`You still have <strong>${plural(n, "review")}</strong> to finish for ${esc(q)}. The deadline is <strong>${esc(fmtDate(deadline))}</strong>.`) +
      p("Anything you already answered is saved.") + btn("#/reviews", "Continue my reviews")
  }),
  published: (name, q) => ({
    subject: `Your ${q} results are ready`,
    preheader: "See your scorecard and feedback. Everything here is private to you.",
    title: `Hi ${first(name)}, your ${q} results are in`,
    bodyHtml: p("Your scorecard and feedback are ready. If anything looks off, you can challenge it from the same page and People & Culture will review it.") + btn("#/appraisals", "See my results")
  }),
  goalsSubmitted: (lead, who, q) => ({
    subject: `${who} submitted ${q} goals for your check`,
    preheader: "Confirm them or send them back. It takes a minute.",
    title: `${first(lead)}, ${who} needs you to confirm goals`,
    bodyHtml: p(`${esc(who)} entered their ${esc(q)} goal numbers. They only count toward the review score once you confirm them.`) + btn("#/team", "Check goals")
  }),
  goalsDecision: (name, q, ok, note) => ({
    subject: ok ? `Your ${q} goals were confirmed` : `Your ${q} goals need a change`,
    preheader: ok ? "They now count toward your review score." : "Your lead sent them back with a note.",
    title: ok ? `Hi ${first(name)}, your goals are confirmed` : `Hi ${first(name)}, please update your goals`,
    bodyHtml: (ok ? p("Your numbers are locked in and will count toward your score.") : p(`Your lead's note: <em>${esc(note || "")}</em>`)) + btn("#/goals", ok ? "View goals" : "Update goals")
  }),
  challengeNew: (who, q, section, reason) => ({
    subject: `${who} challenged their ${q} ${section}`,
    preheader: String(reason).slice(0, 110),
    title: `${who} raised a challenge`,
    bodyHtml: p(`<strong>${esc(section)}</strong>, ${esc(q)}`) + p(`<em>${esc(reason)}</em>`) + btn("#/hr/challenges", "Open challenges")
  }),
  challengeResolved: (name, q, status, note) => ({
    subject: `Update on your ${q} challenge`,
    preheader: "People & Culture has replied.",
    title: `Hi ${first(name)}, your challenge was ${status.toLowerCase()}`,
    bodyHtml: p(`<em>${esc(note)}</em>`) + btn("#/appraisals", "See my results")
  })
};

export async function sendBatch(list) {
  for (let i = 0; i < list.length; i += 5) await Promise.all(list.slice(i, i + 5).map(sendMail));
}

// Who gets which bulk email. Sorted so chunked sending is stable.
export async function recipients(type, q, deadline) {
  const roster = await getRoster();
  const byEmail = new Map(roster.map((r) => [r.email, r]));
  if (type === "published") {
    const cal = (await readTab("Calibration")).rows.filter((r) => String(r.Quarter) === q && r.Status === "Published");
    return cal.map((r) => byEmail.get(lower(r.Email))).filter(Boolean).sort((a, b) => a.email.localeCompare(b.email))
      .map((r) => ({ to: r.email, ...mails.published(r.name, q) }));
  }
  const asg = (await readTab("Assignments")).rows.filter((a) => String(a.Quarter) === q && (type === "open" || a.Status !== "Submitted"));
  const count = {};
  asg.forEach((a) => { const e = lower(a.ReviewerEmail); count[e] = (count[e] || 0) + 1; });
  return Object.keys(count).sort().map((e) => {
    const r = byEmail.get(e); if (!r || !r.active) return null;
    return { to: e, ...mails[type](r.name, q, count[e], deadline) };
  }).filter(Boolean);
}
