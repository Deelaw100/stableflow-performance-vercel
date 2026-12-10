import { readTab, appendRow, updateRow, getValues, putValues, appendValues, ensureTabs } from "./google.js";
import { getRoster } from "./session.js";
import { SCHEMA } from "./schema.js";
import * as L from "./logic.js";
import { fail, rows, getCycles, openCycle, currentCycle, scoresFor, audit, now, accessOf, home } from "./handlers.js";

const { lower, num, mean, r2 } = L;
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);

/* ---------------------------------------------------------------------------
   Profiles (text) and Media (photos). Both tabs are created on first use, so
   nobody has to run setup. Photos are small JPEGs kept as text in the Media tab.
--------------------------------------------------------------------------- */
let tabsReady = false;
async function ready() {
  if (tabsReady) return;
  const probe = async () => { await readTab("Profiles", { fresh: true }); await getValues("'Media'!A1:A1"); };
  try { await probe(); tabsReady = true; return; }
  catch (e) { if (!/Unable to parse range|not found|Requested entity/i.test(e.message)) throw e; }
  try { await ensureTabs({ Profiles: SCHEMA.Profiles, Media: SCHEMA.Media }); } catch { /* another request may have created them */ }
  await probe();
  tabsReady = true;
}
const profiles = async (o) => { await ready(); return (await readTab("Profiles", o)).rows; };

async function upsertProfile(email, patch) {
  const all = await profiles({ fresh: true });
  const row = all.find((r) => lower(r.Email) === email);
  const rec = { ...patch, UpdatedAt: now() };
  if (row) await updateRow("Profiles", row._row, rec);
  else await appendRow("Profiles", { Email: email, ...rec });
}

const mediaIdx = new Map();
async function mediaRow(key, fresh = false) {
  if (!fresh && mediaIdx.has(key)) return mediaIdx.get(key);
  const col = await getValues("'Media'!A:A");
  col.forEach((r, i) => { if (r[0]) mediaIdx.set(String(r[0]), i + 1); });
  return mediaIdx.get(key) || 0;
}
async function writeMedia(key, data) {
  const row = await mediaRow(key, true);
  if (row) { await putValues(`'Media'!B${row}:C${row}`, [[data, now()]]); return; }
  const d = await appendValues("Media", [[key, data, now()]]);
  const m = /!A(\d+)/.exec((d.updates && d.updates.updatedRange) || "");
  if (m) mediaIdx.set(key, Number(m[1]));
}
export async function readPhoto(email, kind) {
  await ready();
  const key = `${email}|${kind}`;
  let row = await mediaRow(key);
  if (!row) row = await mediaRow(key, true);
  if (!row) return null;
  const v = await getValues(`'Media'!B${row}`);
  const data = v[0] && v[0][0];
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(data || "");
  return m ? Buffer.from(m[1], "base64") : null;
}

const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
function checkJpeg(data, max, label) {
  if (typeof data !== "string" || data.length > max) fail(`${label} is too large. Try a smaller picture.`);
  const m = JPEG.exec(data);
  if (!m) fail(`${label} must be a JPEG.`);
  const b = Buffer.from(m[1], "base64");
  if (b.length < 300 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) fail(`${label} is not a valid picture.`);
}

/* ---------------------------------------------------------------------------
   Profile
--------------------------------------------------------------------------- */
const PARTS = [
  ["photo", "Add a profile photo", 25, (r) => num(r.AvatarVer) > 0],
  ["banner", "Add a banner", 15, (r) => num(r.BannerVer) > 0],
  ["phone", "Add a phone number", 15, (r) => !!clean(r.Phone, 40)],
  ["location", "Add your location", 15, (r) => !!clean(r.Location, 100)],
  ["bio", "Write a short bio", 30, (r) => !!clean(r.Bio, 700)]
];
const completeness = (pr) => {
  const items = PARTS.map(([k, label, pts, ok]) => ({ k, label, pts, done: !!ok(pr || {}) }));
  return { pct: items.reduce((a, i) => a + (i.done ? i.pts : 0), 0), items };
};

async function perfFor(p) {
  const cycles = await getCycles(), cur = currentCycle(cycles), open = openCycle(cycles);
  const [cal, goals, asg] = await Promise.all([rows("Calibration"), rows("Goals"), rows("Assignments")]);
  const pub = cal.filter((c) => c.Status === "Published");
  const mine = pub.filter((c) => lower(c.Email) === p.email);
  const trend = mine.map((c) => ({ quarter: String(c.Quarter), final: num(c.Final) }));
  const last = mine[mine.length - 1];
  let latest = null;
  if (last) {
    const same = pub.filter((c) => c.Quarter === last.Quarter).map((c) => num(c.Final)).filter((n) => n !== null);
    latest = { quarter: String(last.Quarter), final: num(last.Final), rating: last.Rating, band: L.band(num(last.Final), same) };
  }
  let g = null;
  if (cur) {
    const x = goals.find((r) => String(r.Quarter) === cur.quarter && lower(r.Email) === p.email);
    g = { quarter: cur.quarter, status: x ? x.Status : "None", assigned: x ? num(x.Assigned) || 0 : 0, completed: x ? num(x.Completed) || 0 : 0, inProgress: x ? num(x.InProgress) || 0 : 0 };
  }
  let reviews = null;
  if (open) {
    const a = asg.filter((r) => r.Quarter === open.quarter && lower(r.ReviewerEmail) === p.email);
    reviews = { quarter: open.quarter, total: a.length, done: a.filter((r) => r.Status === "Submitted").length };
  }
  return { trend, latest, goals: g, reviews };
}

export async function profileGet(u, { email }) {
  const target = lower(email || u.email);
  const roster = await getRoster();
  const p = roster.find((x) => x.email === target);
  if (!p || (!p.active && u.access === "employee")) fail("Person not found", 404);
  const isSelf = p.email === u.email, staff = u.access !== "employee";
  const pr = (await profiles()).find((r) => lower(r.Email) === target) || {};
  const lead = roster.find((x) => x.active && x.email !== p.email && lower(x.name) === lower(p.lead)) || null;
  const reports = roster.filter((x) => x.active && x.email !== p.email && lower(x.lead) === lower(p.name));
  return {
    person: { name: p.name, email: p.email, role: p.role, dept: p.dept, tier: p.tier, lead: p.lead, active: p.active, joined: p.added, access: isSelf || staff ? p.access : null },
    profile: { phone: clean(pr.Phone, 40), location: clean(pr.Location, 100), bio: clean(pr.Bio, 700), avatarVer: num(pr.AvatarVer) || 0, bannerVer: num(pr.BannerVer) || 0 },
    isSelf, staff,
    leadInfo: lead && { name: lead.name, email: lead.email, role: lead.role },
    reports: reports.map((x) => ({ name: x.name, email: x.email, role: x.role })),
    perf: isSelf || staff ? await perfFor(p) : null,
    completeness: isSelf ? completeness(pr) : null
  };
}

export async function profileSave(u, { phone, location, bio }) {
  phone = clean(phone, 30); location = clean(location, 80);
  bio = String(bio ?? "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, 600);
  if (phone && !/^[0-9+()\-\s]{5,30}$/.test(phone)) fail("Phone can use digits, spaces, + ( ) and - only.");
  await upsertProfile(u.email, { Phone: phone, Location: location, Bio: bio });
  const pr = (await profiles({ fresh: true })).find((r) => lower(r.Email) === u.email) || {};
  return { ok: true, completeness: completeness(pr) };
}

export async function profilePhoto(u, { kind, data, thumb }) {
  if (!["avatar", "banner"].includes(kind)) fail("Unknown picture type.");
  checkJpeg(data, 48000, kind === "avatar" ? "Photo" : "Banner");
  if (kind === "avatar") checkJpeg(thumb, 14000, "Thumbnail");
  await ready();
  await writeMedia(`${u.email}|${kind}`, data);
  const ver = Date.now();
  await upsertProfile(u.email, kind === "avatar" ? { AvatarVer: ver, Thumb: thumb } : { BannerVer: ver });
  return { ok: true, ver };
}

export async function profilePhotoRemove(u, { kind }) {
  if (!["avatar", "banner"].includes(kind)) fail("Unknown picture type.");
  await ready();
  const row = await mediaRow(`${u.email}|${kind}`, true);
  if (row) await putValues(`'Media'!B${row}:C${row}`, [["", now()]]);
  await upsertProfile(u.email, kind === "avatar" ? { AvatarVer: 0, Thumb: "" } : { BannerVer: 0 });
  return { ok: true };
}

/* ---------------------------------------------------------------------------
   Directory (everyone)
--------------------------------------------------------------------------- */
export async function directoryList() {
  const roster = (await getRoster()).filter((p) => p.active);
  const pr = new Map();
  try { (await profiles()).forEach((r) => pr.set(lower(r.Email), r)); } catch { /* photos are optional */ }
  return {
    people: roster.map((p) => { const r = pr.get(p.email) || {}; return { name: p.name, email: p.email, role: p.role, dept: p.dept, tier: p.tier, lead: p.lead, location: clean(r.Location, 100), bannerVer: num(r.BannerVer) || 0 }; })
      .sort((a, b) => a.name.localeCompare(b.name)),
    depts: [...new Set(roster.map((p) => p.dept).filter(Boolean))].sort()
  };
}

export async function directoryThumbs() {
  const out = {};
  try {
    const roster = (await getRoster()).filter((p) => p.active);
    const pr = new Map();
    (await profiles()).forEach((r) => pr.set(lower(r.Email), r));
    roster.forEach((p) => { const r = pr.get(p.email); if (r && r.Thumb) out[p.name.toLowerCase()] = r.Thumb; });
  } catch { /* the app works without photos */ }
  return { thumbs: out };
}

/* ---------------------------------------------------------------------------
   Company dashboard (HR and admin): everything in one place
--------------------------------------------------------------------------- */
const RATINGS = ["Exceptional", "Exceeds Expectations", "Meets Expectations", "Partially Meets Expectations", "Below Expectations"];
export async function companyOverview(u, { quarter }) {
  const [cycles, rosterAll] = await Promise.all([getCycles(), getRoster()]);
  const roster = rosterAll.filter((p) => p.active);
  const cy = (quarter && cycles.find((c) => c.quarter === quarter)) || currentCycle(cycles);
  const byDept = {}, byTier = {};
  roster.forEach((p) => { const d = p.dept || "Unassigned"; (byDept[d] ||= { dept: d, people: 0 }).people++; byTier[p.tier || "Other"] = (byTier[p.tier || "Other"] || 0) + 1; });
  const names = new Set(roster.map((p) => lower(p.name)));
  const base = {
    people: roster.length, inactive: rosterAll.length - roster.length,
    roles: { admin: roster.filter((p) => p.access === "admin").length, hr: roster.filter((p) => p.access === "hr").length },
    noLead: roster.filter((p) => !p.lead || !names.has(lower(p.lead))).length,
    tiers: Object.entries(byTier).map(([tier, n]) => ({ tier, n })).sort((a, b) => b.n - a.n),
    cycles: cycles.filter((c) => c.status !== "Draft").map((c) => c.quarter).reverse()
  };
  const cal = (await rows("Calibration")).filter((c) => c.Status === "Published");
  const qs = [...new Set(cal.map((c) => String(c.Quarter)))];
  const trend = qs.map((q) => { const v = cal.filter((c) => String(c.Quarter) === q).map((c) => num(c.Final)).filter((n) => n !== null); return { quarter: q, final: r2(mean(v)), n: v.length }; });
  if (!cy) return { ...base, cycle: null, depts: Object.values(byDept), trend, distribution: [], top: [] };

  const { d, list } = await scoresFor(cy.quarter);
  const deptOf = new Map(roster.map((p) => [p.email, p.dept || "Unassigned"]));
  const total = d.asg.length, done = d.asg.filter((a) => a.Status === "Submitted").length;
  const finals = list.map((x) => x.final).filter((n) => n !== null);
  Object.values(byDept).forEach((x) => Object.assign(x, { scored: 0, sum: 0, rTotal: 0, rDone: 0, gAssigned: 0, gCompleted: 0 }));
  list.forEach((x) => { const b = byDept[x.dept || "Unassigned"]; if (b && x.final !== null) { b.scored++; b.sum += x.final; } });
  d.asg.forEach((a) => { const b = byDept[deptOf.get(lower(a.ReviewerEmail))]; if (b) { b.rTotal++; if (a.Status === "Submitted") b.rDone++; } });
  d.goals.filter((g) => g.Status === "Verified").forEach((g) => { const b = byDept[deptOf.get(lower(g.Email))]; if (b) { b.gAssigned += num(g.Assigned) || 0; b.gCompleted += num(g.Completed) || 0; } });
  const depts = Object.values(byDept).map((x) => ({
    dept: x.dept, people: x.people, avg: x.scored ? r2(x.sum / x.scored) : null,
    reviews: x.rTotal ? Math.round((x.rDone / x.rTotal) * 100) : null, goals: x.gAssigned ? Math.round((x.gCompleted / x.gAssigned) * 100) : null
  })).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || b.people - a.people);
  const ga = d.goals.filter((g) => g.Status === "Verified").reduce((s, g) => s + (num(g.Assigned) || 0), 0);
  const gc = d.goals.filter((g) => g.Status === "Verified").reduce((s, g) => s + (num(g.Completed) || 0), 0);
  const challenges = (await rows("Challenges")).filter((c) => c.Status === "Open").length;
  return {
    ...base, cycle: { quarter: cy.quarter, status: cy.status, deadline: cy.deadline },
    reviews: { total, done, pct: total ? Math.round((done / total) * 100) : 0 },
    avg: r2(mean(finals)), scored: finals.length,
    goals: { verified: d.goals.filter((g) => g.Status === "Verified").length, submitted: d.goals.filter((g) => g.Status === "Submitted").length, none: Math.max(0, roster.length - d.goals.length), pct: ga ? Math.round((gc / ga) * 100) : null },
    challenges, lowData: list.filter((x) => x.lowData).length,
    distribution: RATINGS.map((r) => ({ rating: r, n: list.filter((x) => x.final !== null && x.rating === r).length })),
    depts, trend,
    top: [...list].filter((x) => x.final !== null).sort((a, b) => b.final - a.final).slice(0, 5).map((x) => ({ name: x.name, email: x.email, role: x.role, dept: x.dept, final: x.final, rating: x.rating }))
  };
}

/* ---------------------------------------------------------------------------
   Admin console (admin only)
--------------------------------------------------------------------------- */
async function auditRows(limit) {
  const [log, roster] = await Promise.all([rows("AuditLog", { fresh: true }), getRoster()]);
  const who = new Map(roster.map((p) => [p.email, p.name]));
  return log.slice(-limit).reverse().map((r) => ({ time: r.Time, actor: who.get(lower(r.Actor)) || r.Actor, action: r.Action, detail: String(r.Detail || "").slice(0, 300) }));
}

export async function adminOverview() {
  const roster = await getRoster({ fresh: true });
  const act = roster.filter((p) => p.active);
  const byName = new Map(act.map((p) => [lower(p.name), p]));
  const issues = [];
  const noLead = act.filter((p) => !p.lead && p.tier !== "Senior Management");
  if (noLead.length) issues.push({ tone: "amber", title: `${noLead.length} ${noLead.length === 1 ? "person has" : "people have"} no direct lead`, detail: "They get no manager review. Set a lead in People.", names: noLead.slice(0, 6).map((p) => p.name) });
  const badLead = act.filter((p) => p.lead && !byName.has(lower(p.lead)));
  if (badLead.length) issues.push({ tone: "coral", title: `${badLead.length} lead name${badLead.length === 1 ? "" : "s"} do not match anyone active`, detail: "A typo or an inactive lead breaks the manager link.", names: badLead.slice(0, 6).map((p) => `${p.name} (${p.lead})`) });
  const dupes = act.filter((p, i) => act.findIndex((x) => lower(x.name) === lower(p.name)) !== i);
  if (dupes.length) issues.push({ tone: "coral", title: "Two active people share a name", detail: "Leads are matched by name, so this can link the wrong person.", names: dupes.map((p) => p.name) });
  const noDept = act.filter((p) => !p.dept);
  if (noDept.length) issues.push({ tone: "amber", title: `${noDept.length} ${noDept.length === 1 ? "person has" : "people have"} no department`, detail: "They are grouped as Unassigned in reports.", names: noDept.slice(0, 6).map((p) => p.name) });
  if (act.filter((p) => p.access === "admin").length < 2) issues.push({ tone: "amber", title: "Only one active admin", detail: "Add a second admin so access is never stuck behind one person.", names: [] });
  return {
    counts: { active: act.length, inactive: roster.length - act.length, admin: act.filter((p) => p.access === "admin").length, hr: act.filter((p) => p.access === "hr").length, employee: act.filter((p) => p.access === "employee").length },
    issues, recent: await auditRows(8)
  };
}
export async function adminAudit(u, { limit }) {
  return { items: await auditRows(Math.min(300, Math.max(10, Number(limit) || 150))) };
}

async function rosterRow(email) {
  const t = await rows("Roster", { fresh: true });
  const row = t.find((r) => lower(r.Email) === email);
  if (!row) fail("Person not found", 404);
  return { row, all: t };
}
const activeAdminsExcept = (all, email) => all.filter((r) => lower(r.Email) !== email && accessOf(r.Access) === "admin" && ["yes", "true", "y", "1", "active"].includes(lower(r.Active))).length;

export async function adminAccessSet(u, { email, access }) {
  email = lower(email);
  if (!["employee", "hr", "admin"].includes(access)) fail("Pick Employee, HR or Admin.");
  if (email === u.email) fail("You can't change your own access.", 409);
  const { row, all } = await rosterRow(email);
  const was = accessOf(row.Access);
  if (was === access) return { ok: true };
  if (was === "admin" && !activeAdminsExcept(all, email)) fail("There must always be one active admin.", 409);
  await updateRow("Roster", row._row, { Access: access === "employee" ? "" : access === "hr" ? "HR" : "Admin" });
  await audit(u.email, "access-set", `${email}: ${was} to ${access}`);
  return { ok: true };
}
export async function adminStatusSet(u, { email, active }) {
  email = lower(email);
  if (email === u.email) fail("You can't deactivate yourself.", 409);
  const { row, all } = await rosterRow(email);
  if (!active && accessOf(row.Access) === "admin" && !activeAdminsExcept(all, email)) fail("There must always be one active admin.", 409);
  await updateRow("Roster", row._row, { Active: active ? "Yes" : "No" });
  await audit(u.email, active ? "person-activate" : "person-deactivate", email);
  return { ok: true };
}

// The home page, plus the person's profile progress and picture versions.
export async function homePlus(u, body) {
  const out = await home(u, body);
  try {
    const pr = (await profiles()).find((r) => lower(r.Email) === u.email) || {};
    out.profile = { completeness: completeness(pr).pct, avatarVer: num(pr.AvatarVer) || 0, bannerVer: num(pr.BannerVer) || 0 };
  } catch { out.profile = { completeness: null, avatarVer: 0, bannerVer: 0 }; }
  return out;
}

export const EXTRA = {
  home: homePlus,
  "profile.get": profileGet, "profile.save": profileSave, "profile.photo": profilePhoto, "profile.photo.remove": profilePhotoRemove,
  "directory.list": directoryList, "directory.thumbs": directoryThumbs,
  "company.overview": companyOverview,
  "admin.overview": adminOverview, "admin.audit": adminAudit, "admin.access.set": adminAccessSet, "admin.status.set": adminStatusSet
};
