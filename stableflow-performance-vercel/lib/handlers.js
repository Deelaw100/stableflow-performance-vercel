import crypto from "node:crypto";
import { readTab, appendRow, appendRows, updateRow, batchUpdateRows } from "./google.js";
import { getRoster } from "./session.js";
import * as L from "./logic.js";
import { mails, sendBatch, recipients } from "./notify.js";
import { sendMail } from "./mail.js";

const { lower, num, criteriaFor } = L;
export const fail = (m, s = 400) => { const e = new Error(m); e.status = s; throw e; };
const rid = () => crypto.randomBytes(5).toString("hex");
const now = () => new Date().toISOString();
const rows = async (t, o) => (await readTab(t, o)).rows;
const audit = async (actor, action, detail) => { try { await appendRow("AuditLog", { Time: now(), Actor: actor, Action: action, Detail: detail }); } catch {} };
const hrMail = () => process.env.PC_EMAIL || process.env.SMTP_USER;

/* ---------- shared loaders ---------- */
const getCycles = async () => (await rows("Cycles")).filter((r) => r.Quarter).map((r) => ({
  quarter: String(r.Quarter), status: r.Status || "Draft", opens: r.Opens || "", deadline: r.Deadline || "",
  closedAt: r.ClosedAt || "", publishedAt: r.PublishedAt || "", _row: r._row }));
const openCycle = (cs) => cs.find((c) => c.status === "Open") || null;
const currentCycle = (cs) => openCycle(cs) || [...cs].reverse().find((c) => c.status === "Closed" || c.status === "Published") || cs[cs.length - 1] || null;
const findCycle = async (q) => { const c = (await getCycles()).find((x) => x.quarter === q); if (!c) fail("Cycle not found", 404); return c; };
async function getSettings() {
  const s = { ...L.DEFAULTS };
  (await rows("Settings")).forEach((r) => { if (r.Key in L.DEFAULTS) { const n = num(r.Value); if (n !== null) s[r.Key] = n; } });
  return s;
}
async function qData(q) {
  const [roster, asg, subs, goals, cal] = await Promise.all([getRoster(), rows("Assignments"), rows("Submissions"), rows("Goals"), rows("Calibration")]);
  const f = (a) => a.filter((r) => String(r.Quarter) === q);
  return { roster, asg: f(asg), subs: f(subs), goals: f(goals), cal: f(cal) };
}
const scoresFor = async (q) => { const d = await qData(q); return { d, settings: await getSettings(), list: L.compute({ people: d.roster, subs: d.subs, goals: d.goals, cal: d.cal, settings: await getSettings() }) }; };
const pub = (p) => ({ name: p.name, email: p.email, role: p.role, dept: p.dept, tier: p.tier, lead: p.lead, access: p.access });
const lastDraft = (drafts, id, email) => {
  const m = drafts.filter((d) => d.AssignmentID === id && lower(d.ReviewerEmail) === email);
  const d = m[m.length - 1]; if (!d || !d.Data) return null;
  try { return JSON.parse(d.Data); } catch { return null; }
};
const card = (a, drafts, roster, email) => {
  const who = roster.find((p) => p.email === lower(a.RevieweeEmail)) || {};
  const dr = lastDraft(drafts, a.ID, email);
  return { id: a.ID, reviewee: a.Reviewee, email: lower(a.RevieweeEmail), role: who.role || "", dept: who.dept || "", tier: who.tier || "",
    relationship: a.Relationship, status: a.Status, answered: dr ? Object.keys(dr.scores || {}).length : 0, total: criteriaFor(who.tier).length };
};
const reportsOf = (roster, u) => roster.filter((p) => p.active && lower(p.lead) === lower(u.name) && p.email !== u.email);

/* =============== EMPLOYEE =============== */
export async function home(u) {
  const cycles = await getCycles(), open = openCycle(cycles), cur = currentCycle(cycles);
  const [asg, drafts, goals, cal, roster] = await Promise.all([rows("Assignments"), rows("Drafts"), rows("Goals"), rows("Calibration"), getRoster()]);
  const out = { cycle: cur && { quarter: cur.quarter, status: cur.status, deadline: cur.deadline }, reviews: null, goals: null, trend: [], latest: null, toVerify: 0 };
  if (open) {
    const mine = asg.filter((a) => a.Quarter === open.quarter && lower(a.ReviewerEmail) === u.email);
    out.reviews = { quarter: open.quarter, total: mine.length, done: mine.filter((a) => a.Status === "Submitted").length,
      items: mine.filter((a) => a.Status !== "Submitted").slice(0, 4).map((a) => card(a, drafts, roster, u.email)) };
  }
  if (cur) {
    const g = goals.find((x) => String(x.Quarter) === cur.quarter && lower(x.Email) === u.email);
    out.goals = g ? { quarter: cur.quarter, assigned: num(g.Assigned) || 0, completed: num(g.Completed) || 0, inProgress: num(g.InProgress) || 0, status: g.Status } : { quarter: cur.quarter, status: "None" };
    const team = reportsOf(roster, u).map((p) => p.email);
    out.toVerify = goals.filter((x) => String(x.Quarter) === cur.quarter && x.Status === "Submitted" && team.includes(lower(x.Email))).length;
  }
  const mineCal = cal.filter((c) => lower(c.Email) === u.email && c.Status === "Published");
  out.trend = mineCal.map((c) => ({ quarter: String(c.Quarter), final: num(c.Final) }));
  const last = mineCal[mineCal.length - 1];
  if (last) {
    const same = cal.filter((c) => c.Quarter === last.Quarter && c.Status === "Published").map((c) => num(c.Final)).filter((n) => n !== null);
    out.latest = { quarter: String(last.Quarter), final: num(last.Final), rating: last.Rating, band: L.band(num(last.Final), same) };
  }
  return out;
}

export async function reviews(u) {
  const open = openCycle(await getCycles());
  if (!open) return { cycle: null, items: [] };
  const [asg, drafts, roster] = await Promise.all([rows("Assignments"), rows("Drafts"), getRoster()]);
  const items = asg.filter((a) => a.Quarter === open.quarter && lower(a.ReviewerEmail) === u.email).map((a) => card(a, drafts, roster, u.email));
  return { cycle: { quarter: open.quarter, deadline: open.deadline }, items };
}

async function myAssignment(u, id, { allowSubmitted = false } = {}) {
  const a = (await rows("Assignments")).find((x) => x.ID === id);
  if (!a || lower(a.ReviewerEmail) !== u.email) fail("Review not found", 404);
  const cy = (await getCycles()).find((c) => c.quarter === String(a.Quarter));
  if (!cy || cy.status !== "Open") fail("This review cycle is not open.", 409);
  if (a.Status === "Submitted" && !allowSubmitted) fail("This review was already submitted.", 409);
  const who = (await getRoster()).find((p) => p.email === lower(a.RevieweeEmail));
  if (!who) fail("Person not found", 404);
  return { a, cy, who };
}

export async function reviewGet(u, { id }) {
  const { a, cy, who } = await myAssignment(u, id);
  const drafts = await rows("Drafts");
  return { id: a.ID, quarter: String(a.Quarter), deadline: cy.deadline, relationship: a.Relationship,
    reviewee: { name: who.name, role: who.role, dept: who.dept, tier: who.tier },
    criteria: criteriaFor(who.tier), labels: L.SCORE_LABELS, draft: lastDraft(drafts, a.ID, u.email) || { scores: {}, comments: {} } };
}

export async function reviewSave(u, { id, data }) {
  const { a, who } = await myAssignment(u, id);
  const clean = L.cleanDraft(a.Relationship, who.tier, data);
  const all = await rows("Drafts");
  const prev = all.filter((d) => d.AssignmentID === id).pop();
  const rec = { AssignmentID: id, ReviewerEmail: u.email, Data: JSON.stringify(clean), UpdatedAt: now() };
  if (prev) await updateRow("Drafts", prev._row, rec); else await appendRow("Drafts", rec);
  return { ok: true };
}

export async function reviewSubmit(u, { id, data }) {
  const { a, who } = await myAssignment(u, id, { allowSubmitted: true });
  const fresh = (await rows("Assignments", { fresh: true })).find((x) => x.ID === id);
  if (fresh.Status === "Submitted") return { ok: true, already: true };
  const clean = L.cleanDraft(a.Relationship, who.tier, data);
  const err = L.validateSubmit(a.Relationship, who.tier, clean); if (err) fail(err);
  const vals = Object.values(clean.scores);
  await appendRow("Submissions", { ID: rid(), Quarter: a.Quarter, AssignmentID: id, ReviewerEmail: u.email, RevieweeEmail: lower(a.RevieweeEmail),
    Relationship: a.Relationship, Scores: JSON.stringify(clean.scores), Average: L.r2(L.mean(vals)),
    Strengths: clean.comments.strengths, Growth: clean.comments.growth, Recommendation: clean.comments.recommendation,
    CultureFit: clean.comments.cultureFit ?? "", Verdict: clean.comments.verdict ?? "", SubmittedAt: now() });
  await updateRow("Assignments", fresh._row, { Status: "Submitted", SubmittedAt: now() });
  const left = (await rows("Assignments", { fresh: true })).filter((x) => x.Quarter === a.Quarter && lower(x.ReviewerEmail) === u.email && x.Status !== "Submitted").length;
  return { ok: true, remaining: left };
}

export async function appraisals(u, { quarter }) {
  const cal = (await rows("Calibration")).filter((c) => c.Status === "Published");
  const mine = cal.filter((c) => lower(c.Email) === u.email);
  const quarters = mine.map((c) => String(c.Quarter));
  if (!quarters.length) return { quarters: [], quarter: null };
  const q = quarters.includes(quarter) ? quarter : quarters[quarters.length - 1];
  const c = mine.find((x) => String(x.Quarter) === q);
  const settings = await getSettings();
  const finals = cal.filter((x) => String(x.Quarter) === q).map((x) => num(x.Final)).filter((n) => n !== null);
  const subs = (await rows("Submissions")).filter((s) => String(s.Quarter) === q && lower(s.RevieweeEmail) === u.email);
  const pick = (rel) => subs.filter((s) => s.Relationship === rel).map((s) => ({ strengths: s.Strengths, growth: s.Growth, recommendation: s.Recommendation }));
  const peer = pick("Peer"), reps = pick("Report");
  const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);
  const challenges = (await rows("Challenges")).filter((x) => String(x.Quarter) === q && lower(x.Email) === u.email)
    .map((x) => ({ id: x.ID, section: x.Section, reason: x.Reason, status: x.Status, note: x.HRNote, at: x.CreatedAt }));
  return {
    quarters, quarter: q, minAnon: settings.MIN_ANON,
    score: { self: num(c.Self), manager: num(c.Manager), peer: num(c.Peer), reports: num(c.Reports), goals: num(c.Goals), raw: num(c.Raw), adjustment: num(c.Adjustment) || 0, final: num(c.Final), rating: c.Rating },
    band: L.band(num(c.Final), finals),
    trend: mine.map((x) => ({ quarter: String(x.Quarter), final: num(x.Final) })),
    feedback: { self: pick("Self"), manager: pick("Manager"),
      peer: peer.length >= settings.MIN_ANON ? shuffle(peer) : null, reports: reps.length >= settings.MIN_ANON ? shuffle(reps) : null },
    counts: { peer: peer.length, reports: reps.length }, challenges
  };
}

const SECTIONS = ["Scorecard", "Manager feedback", "Peer feedback", "Reports feedback", "Goals score", "Other"];
export async function challengeCreate(u, { quarter, section, reason }) {
  reason = String(reason || "").trim();
  if (!SECTIONS.includes(section)) fail("Pick what you are challenging.");
  if (reason.length < 10) fail("Please explain in at least a sentence.");
  if (reason.length > 800) fail("Please keep it under 800 characters.");
  const pubd = (await rows("Calibration")).some((c) => String(c.Quarter) === quarter && lower(c.Email) === u.email && c.Status === "Published");
  if (!pubd) fail("Results for that quarter are not published.", 409);
  const open = (await rows("Challenges", { fresh: true })).some((c) => String(c.Quarter) === quarter && lower(c.Email) === u.email && c.Section === section && c.Status === "Open");
  if (open) fail("You already have an open challenge for this.", 409);
  await appendRow("Challenges", { ID: rid(), Quarter: quarter, Email: u.email, Section: section, Reason: reason, Status: "Open", CreatedAt: now() });
  try { await sendMail({ to: hrMail(), ...mails.challengeNew(u.name, quarter, section, reason) }); } catch {}
  return { ok: true };
}

const goalRow = async (q, email, o) => (await rows("Goals", o)).find((g) => String(g.Quarter) === q && lower(g.Email) === email);
const splitNote = (n) => { const [mine, lead] = String(n || "").split("\n---\n"); return { mine: mine || "", lead: lead || "" }; };
export async function goalsGet(u, { quarter }) {
  const cy = currentCycle(await getCycles());
  const q = quarter || (cy && cy.quarter);
  if (!q) return { quarter: null };
  const all = (await rows("Goals")).filter((g) => lower(g.Email) === u.email);
  const g = all.find((x) => String(x.Quarter) === q);
  const sn = splitNote(g && g.Note);
  const lead = (await getRoster()).find((p) => lower(p.name) === lower(u.lead));
  return { quarter: q, leadName: lead ? lead.name : "", status: g ? g.Status : "None",
    assigned: g ? num(g.Assigned) || 0 : 0, completed: g ? num(g.Completed) || 0 : 0, inProgress: g ? num(g.InProgress) || 0 : 0,
    note: sn.mine, leadNote: sn.lead, history: all.filter((x) => String(x.Quarter) !== q).map((x) => ({ quarter: String(x.Quarter), assigned: num(x.Assigned) || 0, completed: num(x.Completed) || 0, status: x.Status })) };
}
export async function goalsSave(u, { quarter, assigned, completed, inProgress, note, submit }) {
  const cy = await findCycle(quarter);
  if (cy.status === "Published") fail("That quarter is closed for edits.", 409);
  const a = Math.floor(Number(assigned)), c = Math.floor(Number(completed)), p = Math.floor(Number(inProgress));
  if ([a, c, p].some((n) => !Number.isFinite(n) || n < 0 || n > 10000)) fail("Enter whole numbers, zero or more.");
  if (c + p > a) fail("Completed plus in progress cannot be more than assigned.");
  if (submit && a === 0) fail("Assigned must be more than zero to submit.");
  const g = await goalRow(quarter, u.email, { fresh: true });
  if (g && (g.Status === "Verified" || g.Status === "Submitted")) fail(`Goals are ${g.Status.toLowerCase()} and locked.`, 409);
  const rec = { Quarter: quarter, Email: u.email, Assigned: a, Completed: c, InProgress: p, Source: "self", Status: submit ? "Submitted" : "Draft",
    VerifiedBy: "", Note: String(note || "").slice(0, 500), UpdatedAt: now() };
  if (g) await updateRow("Goals", g._row, rec); else await appendRow("Goals", rec);
  if (submit) {
    const lead = (await getRoster()).find((x) => lower(x.name) === lower(u.lead));
    if (lead) { try { await sendMail({ to: lead.email, ...mails.goalsSubmitted(lead.name, u.name, quarter) }); } catch {} }
  }
  return { ok: true };
}
export async function teamList(u, { quarter }) {
  const cy = currentCycle(await getCycles());
  const q = quarter || (cy && cy.quarter);
  const roster = await getRoster();
  const team = reportsOf(roster, u);
  const goals = (await rows("Goals")).filter((g) => String(g.Quarter) === q);
  return { quarter: q, items: team.map((p) => { const g = goals.find((x) => lower(x.Email) === p.email);
    return { name: p.name, email: p.email, role: p.role, assigned: g ? num(g.Assigned) || 0 : 0, completed: g ? num(g.Completed) || 0 : 0, inProgress: g ? num(g.InProgress) || 0 : 0,
      status: g ? g.Status : "None", note: g ? splitNote(g.Note).mine : "" }; }) };
}
export async function teamVerify(u, { quarter, email, decision, note }) {
  email = lower(email);
  const roster = await getRoster();
  const target = roster.find((p) => p.email === email);
  if (!target) fail("Person not found", 404);
  if (!(u.access !== "employee" || lower(target.lead) === lower(u.name))) fail("You can only check goals for your direct reports.", 403);
  const g = await goalRow(quarter, email, { fresh: true });
  if (!g || g.Status !== "Submitted") fail("Nothing to confirm for this person.", 409);
  const ok = decision === "confirm";
  if (!ok && String(note || "").trim().length < 3) fail("Add a short note so they know what to change.");
  const sn = splitNote(g.Note);
  await updateRow("Goals", g._row, { Status: ok ? "Verified" : "Rejected", VerifiedBy: u.name, UpdatedAt: now(), Note: ok ? g.Note : `${sn.mine}\n---\n${String(note).slice(0, 300)}` });
  try { await sendMail({ to: email, ...mails.goalsDecision(target.name, quarter, ok, note) }); } catch {}
  return { ok: true };
}

/* =============== HR / ADMIN =============== */
const dayEnd = (d) => Date.parse(`${d}T23:59:59Z`);
export async function hrOverview(u, { quarter }) {
  const cycles = await getCycles();
  const cy = (quarter && cycles.find((c) => c.quarter === quarter)) || currentCycle(cycles);
  if (!cy) return { cycle: null };
  const { d, list } = await scoresFor(cy.quarter);
  const total = d.asg.length, done = d.asg.filter((a) => a.Status === "Submitted").length;
  const behind = {};
  d.asg.filter((a) => a.Status !== "Submitted").forEach((a) => { const k = lower(a.ReviewerEmail); (behind[k] ||= { name: a.Reviewer, email: k, pending: 0 }).pending++; });
  const depts = {};
  list.filter((x) => x.final !== null).forEach((x) => { (depts[x.dept || "Unassigned"] ||= []).push(x.final); });
  const challenges = (await rows("Challenges")).filter((c) => c.Status === "Open").length;
  return { cycle: { quarter: cy.quarter, status: cy.status, deadline: cy.deadline, daysLeft: cy.deadline ? Math.ceil((dayEnd(cy.deadline) - Date.now()) / 86400000) : null },
    total, done, people: d.roster.filter((p) => p.active).length,
    behind: Object.values(behind).sort((a, b) => b.pending - a.pending).slice(0, 8),
    byRel: ["Self", "Manager", "Peer", "Report"].map((r) => ({ rel: r, total: d.asg.filter((a) => a.Relationship === r).length, done: d.asg.filter((a) => a.Relationship === r && a.Status === "Submitted").length })),
    depts: Object.entries(depts).map(([dept, v]) => ({ dept, avg: L.r2(L.mean(v)), n: v.length })).sort((a, b) => b.avg - a.avg),
    goals: { submitted: d.goals.filter((g) => g.Status === "Submitted").length, verified: d.goals.filter((g) => g.Status === "Verified").length },
    challenges, lowData: list.filter((x) => x.lowData).length };
}

export async function hrCycles() {
  const [cycles, asg, settings] = await Promise.all([getCycles(), rows("Assignments"), getSettings()]);
  return { settings, cycles: cycles.map((c) => { const a = asg.filter((x) => String(x.Quarter) === c.quarter);
    return { ...c, assignments: a.length, submitted: a.filter((x) => x.Status === "Submitted").length }; }).reverse() };
}
export async function hrCycleCreate(u, { quarter, deadline }) {
  if (!/^Q[1-4] \d{4}$/.test(quarter || "")) fail("Use a label like Q4 2026.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline || "") || !Date.parse(deadline)) fail("Pick a deadline date.");
  if ((await getCycles()).some((c) => c.quarter === quarter)) fail("That cycle already exists.", 409);
  await appendRow("Cycles", { Quarter: quarter, Status: "Draft", Deadline: deadline });
  await audit(u.email, "cycle-create", quarter); return { ok: true };
}
export async function hrCycleDeadline(u, { quarter, deadline }) {
  const c = await findCycle(quarter);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline || "")) fail("Pick a date.");
  await updateRow("Cycles", c._row, { Deadline: deadline }); return { ok: true };
}
export async function hrCycleGenerate(u, { quarter }) {
  const c = await findCycle(quarter);
  if (c.status !== "Draft" && c.status !== "Open") fail("Assignments can only be generated for Draft or Open cycles.", 409);
  const [roster, existing, settings] = await Promise.all([getRoster(), rows("Assignments", { fresh: true }), getSettings()]);
  const ex = existing.filter((a) => String(a.Quarter) === quarter);
  const pairs = L.buildPairs(roster, ex, settings.PEERS_PER_PERSON);
  await appendRows("Assignments", pairs.map((p) => ({ ID: rid(), Quarter: quarter, Reviewer: p.reviewer.name, ReviewerEmail: p.reviewer.email,
    Reviewee: p.reviewee.name, RevieweeEmail: p.reviewee.email, Relationship: p.rel, Status: "Pending" })));
  await audit(u.email, "cycle-generate", `${quarter}: +${pairs.length}`);
  return { added: pairs.length, total: ex.length + pairs.length };
}
export async function hrCycleOpen(u, { quarter }) {
  const cycles = await getCycles(), c = cycles.find((x) => x.quarter === quarter);
  if (!c) fail("Cycle not found", 404);
  if (c.status !== "Draft") fail("Only a Draft cycle can be opened.", 409);
  if (openCycle(cycles)) fail(`${openCycle(cycles).quarter} is still open. Close it first.`, 409);
  if (!(await rows("Assignments", { fresh: true })).some((a) => String(a.Quarter) === quarter)) fail("Generate assignments first.", 409);
  await updateRow("Cycles", c._row, { Status: "Open", Opens: now().slice(0, 10) });
  await audit(u.email, "cycle-open", quarter); return { ok: true };
}
export async function hrCycleClose(u, { quarter }) {
  const c = await findCycle(quarter);
  if (c.status !== "Open") fail("Only an Open cycle can be closed.", 409);
  await updateRow("Cycles", c._row, { Status: "Closed", ClosedAt: now().slice(0, 10) });
  await audit(u.email, "cycle-close", quarter); return { ok: true };
}
export async function hrNotify(u, { quarter, type, offset = 0 }) {
  if (!["open", "reminder", "published"].includes(type)) fail("Unknown email type");
  const c = await findCycle(quarter);
  const list = await recipients(type, quarter, c.deadline);
  const chunk = list.slice(offset, offset + 8);
  await sendBatch(chunk);
  const next = offset + chunk.length;
  if (next >= list.length) await audit(u.email, "notify-" + type, `${quarter}: ${list.length}`);
  return { total: list.length, next, done: next >= list.length };
}
export async function hrSettingsSave(u, body) {
  const t = await readTab("Settings", { fresh: true });
  const add = [], upd = [];
  for (const k of Object.keys(L.DEFAULTS)) {
    if (body[k] === undefined) continue;
    const n = Number(body[k]);
    if (!Number.isFinite(n) || n < 0) fail(`${k} must be a number, zero or more.`);
    if (k === "MIN_ANON" && (n < 2 || n > 10)) fail("Anonymity threshold must be 2 to 10.");
    if (k === "PEERS_PER_PERSON" && (n < 1 || n > 6)) fail("Peers per person must be 1 to 6.");
    const ex = t.rows.find((r) => r.Key === k);
    if (ex) upd.push({ row: ex._row, patch: { Key: k, Value: n } }); else add.push({ Key: k, Value: n });
  }
  await batchUpdateRows("Settings", upd); await appendRows("Settings", add);
  await audit(u.email, "settings", JSON.stringify(body)); return { ok: true };
}

const accessOf = (v) => { const a = String(v || "").trim().toLowerCase(); return a === "admin" ? "admin" : a === "hr" ? "hr" : "employee"; };
const F = ["Name", "Role", "Department", "Tier", "Direct Lead", "Email", "Active", "Access"];
export async function hrPeople() {
  const t = await rows("Roster", { fresh: true });
  const open = openCycle(await getCycles());
  const pend = {};
  if (open) (await rows("Assignments")).filter((a) => String(a.Quarter) === open.quarter && a.Status !== "Submitted").forEach((a) => { const k = lower(a.ReviewerEmail); pend[k] = (pend[k] || 0) + 1; });
  const roster = await getRoster({ fresh: true });
  return { cycle: open && open.quarter, people: roster.map((p) => ({ ...p, pending: pend[p.email] || 0 })), tiers: L.TIERS };
}
export async function hrPersonSave(u, { original, fields }) {
  const f = fields || {};
  const email = lower(f.email);
  if (!f.name || !String(f.name).trim()) fail("Name is required.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("Enter a valid email.");
  if (!L.TIERS.includes(f.tier)) fail("Pick a tier.");
  if (!["admin", "hr", "employee"].includes(f.access)) fail("Pick an access level.");
  const t = await rows("Roster", { fresh: true });
  const rec = { Name: String(f.name).trim(), Role: f.role || "", Department: f.dept || "", Tier: f.tier, "Direct Lead": f.lead || "", Email: email,
    Active: f.active ? "Yes" : "No", Access: f.access === "employee" ? "" : f.access === "hr" ? "HR" : "Admin" };
  if (original) {
    const row = t.find((r) => lower(r.Email) === lower(original));
    if (!row) fail("Person not found", 404);
    const was = accessOf(row.Access);
    if (u.access !== "admin" && was === "admin") fail("Only an admin can edit an admin.", 403);
    if (u.access !== "admin" && was !== f.access) fail("Only an admin can change someone's access level.", 403);
    if (lower(original) === u.email && (!f.active || f.access !== u.access)) fail("You can't change your own access or deactivate yourself.", 409);
    if (email !== lower(original) && t.some((r) => lower(r.Email) === email)) fail("That email is already on the roster.", 409);
    await updateRow("Roster", row._row, rec);
  } else {
    if (u.access !== "admin" && f.access !== "employee") fail("Only an admin can give someone HR or admin access.", 403);
    if (t.some((r) => lower(r.Email) === email)) fail("That email is already on the roster.", 409);
    await appendRow("Roster", { ...rec, Added: now().slice(0, 10) });
  }
  await audit(u.email, original ? "person-edit" : "person-add", email); return { ok: true };
}

export async function hrPersonDetail(u, { email, quarter }) {
  email = lower(email);
  const cycles = await getCycles();
  const cy = (quarter && cycles.find((c) => c.quarter === quarter)) || currentCycle(cycles);
  if (!cy) return { quarter: null };
  const { d, list, settings } = await scoresFor(cy.quarter);
  const s = list.find((x) => x.email === email) || null;
  const subs = d.subs.filter((x) => lower(x.RevieweeEmail) === email);
  const fb = (rel) => subs.filter((x) => x.Relationship === rel).map((x) => ({ strengths: x.Strengths, growth: x.Growth, recommendation: x.Recommendation, cultureFit: x.CultureFit, verdict: x.Verdict }));
  const g = d.goals.find((x) => lower(x.Email) === email);
  const dutyDone = d.asg.filter((a) => lower(a.ReviewerEmail) === email);
  return { quarter: cy.quarter, cycleStatus: cy.status, scores: s, weights: settings,
    feedback: { Manager: fb("Manager"), Peer: fb("Peer"), Report: fb("Report"), Self: fb("Self") },
    goals: g ? { assigned: num(g.Assigned) || 0, completed: num(g.Completed) || 0, inProgress: num(g.InProgress) || 0, status: g.Status, note: splitNote(g.Note).mine } : null,
    duty: { total: dutyDone.length, done: dutyDone.filter((a) => a.Status === "Submitted").length } };
}

export async function hrCalibration(u, { quarter }) {
  const cycles = await getCycles();
  const cy = (quarter && cycles.find((c) => c.quarter === quarter)) || [...cycles].reverse().find((c) => c.status !== "Draft") || null;
  if (!cy) return { cycle: null, cycles: [] };
  const { list, settings } = await scoresFor(cy.quarter);
  return { cycle: cy, cycles: cycles.filter((c) => c.status !== "Draft").map((c) => c.quarter).reverse(), settings,
    list: list.sort((a, b) => (b.final ?? -1) - (a.final ?? -1)) };
}
async function snapshot(q, list, status) {
  const t = await readTab("Calibration", { fresh: true });
  const upd = [], add = [];
  list.forEach((x) => {
    const rec = { Quarter: q, Email: x.email, Self: x.self ?? "", Peer: x.peer ?? "", Manager: x.manager ?? "", Reports: x.reports ?? "", Goals: x.goals ?? "",
      Raw: x.raw ?? "", Adjustment: x.adjustment, Reason: x.reason, Final: x.final ?? "", Rating: x.rating, Status: status, PeerCount: x.peerCount };
    const ex = t.rows.find((r) => String(r.Quarter) === q && lower(r.Email) === x.email);
    if (ex) upd.push({ row: ex._row, patch: rec }); else add.push(rec);
  });
  await batchUpdateRows("Calibration", upd); await appendRows("Calibration", add);
}
export async function hrCalibrationSave(u, { quarter, email, adjustment, reason }) {
  email = lower(email);
  const cy = await findCycle(quarter);
  if (cy.status === "Open") fail("Close the cycle before calibrating.", 409);
  const adj = Math.round(Number(adjustment || 0) * 100) / 100;
  if (!Number.isFinite(adj) || adj < -1 || adj > 1) fail("Adjustment must be between -1 and +1.");
  reason = String(reason || "").trim();
  if (adj !== 0 && reason.length < 5) fail("Add a reason for the adjustment. It is logged.");
  const t = await readTab("Calibration", { fresh: true });
  const ex = t.rows.find((r) => String(r.Quarter) === quarter && lower(r.Email) === email);
  const prevStatus = ex ? ex.Status : "";
  const status = cy.status === "Published" ? "Published" : "Draft";
  const rec = { Quarter: quarter, Email: email, Adjustment: adj, Reason: adj === 0 ? "" : reason, Status: status || prevStatus };
  if (ex) await updateRow("Calibration", ex._row, rec); else await appendRow("Calibration", rec);
  if (cy.status === "Published") {
    const { list } = await scoresFor(quarter);
    const x = list.find((p) => p.email === email);
    if (x) await snapshot(quarter, [x], "Published");
  }
  await audit(u.email, "calibration-adjust", `${quarter} ${email} ${adj} ${reason}`); return { ok: true };
}
export async function hrCalibrationPublish(u, { quarter }) {
  const cy = await findCycle(quarter);
  if (cy.status !== "Closed") fail(cy.status === "Open" ? "Close the cycle first." : "Already published.", 409);
  const { list } = await scoresFor(quarter);
  const ready = list.filter((x) => x.final !== null);
  await snapshot(quarter, ready, "Published");
  await updateRow("Cycles", cy._row, { Status: "Published", PublishedAt: now().slice(0, 10) });
  await audit(u.email, "publish", `${quarter}: ${ready.length}`);
  return { ok: true, published: ready.length };
}
export async function hrChallenges() {
  const roster = await getRoster();
  const list = (await rows("Challenges", { fresh: true })).map((c) => ({ id: c.ID, quarter: String(c.Quarter), name: (roster.find((p) => p.email === lower(c.Email)) || {}).name || c.Email,
    email: lower(c.Email), section: c.Section, reason: c.Reason, status: c.Status, note: c.HRNote, at: c.CreatedAt }));
  return { items: list.reverse() };
}
export async function hrChallengeResolve(u, { id, status, note }) {
  if (!["Resolved", "Declined"].includes(status)) fail("Pick Resolved or Declined.");
  note = String(note || "").trim();
  if (note.length < 5) fail("Write a short reply so they know what happened.");
  const c = (await rows("Challenges", { fresh: true })).find((x) => x.ID === id);
  if (!c) fail("Challenge not found", 404);
  if (c.Status !== "Open") fail("Already closed.", 409);
  await updateRow("Challenges", c._row, { Status: status, HRNote: note, ResolvedAt: now() });
  const p = (await getRoster()).find((x) => x.email === lower(c.Email));
  if (p) { try { await sendMail({ to: p.email, ...mails.challengeResolved(p.name, String(c.Quarter), status, note) }); } catch {} }
  await audit(u.email, "challenge-" + status.toLowerCase(), id); return { ok: true };
}

export const ACTIONS = {
  home, reviews, "review.get": reviewGet, "review.save": reviewSave, "review.submit": reviewSubmit,
  appraisals, "challenge.create": challengeCreate, "goals.get": goalsGet, "goals.save": goalsSave,
  "team.list": teamList, "team.verify": teamVerify,
  "hr.overview": hrOverview, "hr.cycles": hrCycles, "hr.cycle.create": hrCycleCreate, "hr.cycle.deadline": hrCycleDeadline,
  "hr.cycle.generate": hrCycleGenerate, "hr.cycle.open": hrCycleOpen, "hr.cycle.close": hrCycleClose, "hr.notify": hrNotify,
  "hr.settings.save": hrSettingsSave, "hr.people": hrPeople, "hr.person.save": hrPersonSave, "hr.person.detail": hrPersonDetail,
  "hr.calibration": hrCalibration, "hr.calibration.save": hrCalibrationSave, "hr.calibration.publish": hrCalibrationPublish,
  "hr.challenges": hrChallenges, "hr.challenge.resolve": hrChallengeResolve
};

// Shared with lib/extra.js
export { rows, getCycles, openCycle, currentCycle, getSettings, scoresFor, qData, audit, rid, now, reportsOf, splitNote, accessOf };
