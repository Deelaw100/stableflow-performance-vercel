export const TIERS = ["Senior Management", "Lead", "Team Member", "Intern", "Volunteer"];
export const VERDICTS = ["Promote", "Retain", "Develop", "Offboard"];
export const DEFAULTS = { W_SELF: 10, W_MANAGER: 35, W_PEER: 25, W_REPORTS: 15, W_GOALS: 15, MIN_ANON: 3, PEERS_PER_PERSON: 3 };
export const SCORE_LABELS = { 1: "Significantly below expectations", 2: "Partially meets expectations", 3: "Meets expectations", 4: "Exceeds expectations", 5: "Exceptional" };

const C = (id, label, desc) => ({ id, label, desc });
const SM = [
  C("sm1", "Strategic Vision & Execution", "Sets clear direction and drives long-term goals effectively"),
  C("sm2", "Cross-functional Leadership", "Leads and aligns multiple teams toward shared outcomes"),
  C("sm3", "Decision Making Quality", "Makes sound, timely decisions with appropriate information"),
  C("sm4", "Culture Building & Values", "Actively shapes and protects the company culture and values"),
  C("sm5", "Stakeholder Communication", "Communicates clearly and effectively with all stakeholders"),
  C("sm6", "Team Development", "Invests in growing and developing the people they lead"),
  C("sm7", "Delivery on Company OKRs", "Drives tangible progress on company-level objectives")
];
const LEAD = [
  C("l1", "Team Output Quality", "Ensures the team consistently produces high-quality work"),
  C("l2", "Project Delivery", "Delivers projects on time and to the expected standard"),
  C("l3", "People Management & Feedback", "Supports, coaches, and gives clear feedback to direct reports"),
  C("l4", "Communication", "Communicates clearly upward, downward, and across teams"),
  C("l5", "Problem Solving", "Identifies and resolves blockers effectively and creatively"),
  C("l6", "Initiative & Ownership", "Takes ownership without being asked, drives things forward"),
  C("l7", "Cross-team Collaboration", "Works effectively with other departments and leads"),
  C("l8", "Technical Proficiency", "Demonstrates strong expertise relevant to their function")
];
const TM = [
  C("tm1", "Quality of Work", "Produces work that meets or exceeds the expected standard"),
  C("tm2", "Communication", "Communicates clearly, proactively, and professionally"),
  C("tm3", "Reliability & Dependability", "Follows through on commitments consistently and on time"),
  C("tm4", "Learning & Growth", "Actively seeks to improve skills and applies new learnings"),
  C("tm5", "Teamwork & Collaboration", "Works well with others and contributes positively to the team"),
  C("tm6", "Initiative", "Proactively identifies opportunities and acts without being asked"),
  C("tm7", "Adherence to Processes", "Follows agreed workflows, systems, and company processes")
];
export const criteriaFor = (tier) => (tier === "Senior Management" ? SM : tier === "Lead" ? LEAD : TM);

export const lower = (v) => String(v || "").trim().toLowerCase();
export const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
export const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const r2 = (n) => (n === null || n === undefined ? null : Math.round(n * 100) / 100);
export const rating = (s) => s === null ? "" : s >= 4.5 ? "Exceptional" : s >= 3.5 ? "Exceeds Expectations" : s >= 2.5 ? "Meets Expectations" : s >= 1.5 ? "Partially Meets Expectations" : "Below Expectations";

// Standing shown to employees instead of a hard rank.
export function band(final, allFinals) {
  if (final === null || allFinals.length < 5) return null;
  const rank = 1 + allFinals.filter((f) => f > final).length;
  const pct = (rank / allFinals.length) * 100;
  return pct <= 25 ? "Top 25%" : pct <= 50 ? "Upper half" : "Growing";
}

/* ---- review pairing: additive, balanced, never deletes ---- */
export function buildPairs(roster, existing, peersPer, rand = Math.random) {
  const act = roster.filter((p) => p.active);
  const byName = new Map(act.map((p) => [lower(p.name), p]));
  const key = (r, e, rel) => `${lower(r)}|${lower(e)}|${rel}`;
  const have = new Set(existing.map((a) => key(a.ReviewerEmail, a.RevieweeEmail, a.Relationship)));
  const out = [];
  const add = (reviewer, reviewee, rel) => {
    const k = key(reviewer.email, reviewee.email, rel);
    if (have.has(k)) return;
    have.add(k); out.push({ reviewer, reviewee, rel });
  };
  act.forEach((p) => {
    add(p, p, "Self");
    const lead = byName.get(lower(p.lead));
    if (lead && lead.email !== p.email) { add(lead, p, "Manager"); add(p, lead, "Report"); }
  });
  const load = new Map(act.map((p) => [p.email, 0]));
  const got = new Map(act.map((p) => [p.email, 0]));
  existing.filter((a) => a.Relationship === "Peer").forEach((a) => {
    load.set(lower(a.ReviewerEmail), (load.get(lower(a.ReviewerEmail)) || 0) + 1);
    got.set(lower(a.RevieweeEmail), (got.get(lower(a.RevieweeEmail)) || 0) + 1);
  });
  const related = (a, b) => lower(a.lead) === lower(b.name) || lower(b.lead) === lower(a.name);
  const order = [...act].sort(() => rand() - 0.5);
  order.forEach((rv) => {
    let need = peersPer - (got.get(rv.email) || 0);
    while (need > 0) {
      const cands = act
        .filter((c) => c.email !== rv.email && !related(c, rv) && !have.has(key(c.email, rv.email, "Peer")))
        .sort((a, b) => (load.get(a.email) - load.get(b.email)) || ((b.dept === rv.dept) - (a.dept === rv.dept)) || (rand() - 0.5));
      if (!cands.length) break;
      add(cands[0], rv, "Peer");
      load.set(cands[0].email, load.get(cands[0].email) + 1);
      need--;
    }
  });
  return out;
}

/* ---- scoring ---- */
export function compute({ people, subs, goals, cal, settings }) {
  const by = {};
  const slot = (e) => (by[e] ||= { self: [], manager: [], peer: [], reports: [] });
  subs.forEach((s) => {
    const a = num(s.Average); if (a === null) return;
    const k = { Self: "self", Manager: "manager", Peer: "peer", Report: "reports" }[s.Relationship];
    if (k) slot(lower(s.RevieweeEmail))[k].push(a);
  });
  const g = {}; goals.forEach((x) => { g[lower(x.Email)] = x; });
  const c = {}; cal.forEach((x) => { c[lower(x.Email)] = x; });
  const W = { self: settings.W_SELF, manager: settings.W_MANAGER, peer: settings.W_PEER, reports: settings.W_REPORTS, goals: settings.W_GOALS };
  return people.filter((p) => p.active).map((p) => {
    const b = by[p.email] || { self: [], manager: [], peer: [], reports: [] };
    const gr = g[p.email];
    const assigned = num(gr && gr.Assigned);
    const goalScore = gr && gr.Status === "Verified" && assigned > 0 ? Math.min(5, 1 + 4 * ((num(gr.Completed) || 0) / assigned)) : null;
    const comp = { self: mean(b.self), manager: mean(b.manager), peer: mean(b.peer), reports: mean(b.reports), goals: goalScore };
    let tw = 0, sum = 0;
    Object.keys(W).forEach((k) => { if (comp[k] !== null) { sum += comp[k] * W[k]; tw += W[k]; } });
    const raw = tw > 0 ? sum / tw : null;
    const cr = c[p.email];
    const adjustment = num(cr && cr.Adjustment) || 0;
    const final = raw === null ? null : Math.min(5, Math.max(1, raw + adjustment));
    return {
      email: p.email, name: p.name, tier: p.tier, dept: p.dept, role: p.role,
      self: r2(comp.self), manager: r2(comp.manager), peer: r2(comp.peer), reports: r2(comp.reports), goals: r2(comp.goals),
      peerCount: b.peer.length, reportCount: b.reports.length, managerCount: b.manager.length,
      raw: r2(raw), adjustment, reason: (cr && cr.Reason) || "", final: r2(final), rating: rating(final === null ? null : r2(final)),
      calStatus: (cr && cr.Status) || "",
      goalsStatus: gr ? gr.Status : "None",
      lowData: comp.manager === null && b.peer.length < 2
    };
  });
}

/* ---- review validation ---- */
const clip = (s, n) => String(s || "").trim().slice(0, n);
export function cleanDraft(rel, tier, data) {
  const ids = new Set(criteriaFor(tier).map((c) => c.id));
  const scores = {};
  Object.entries((data && data.scores) || {}).forEach(([k, v]) => { const n = Number(v); if (ids.has(k) && n >= 1 && n <= 5 && Number.isInteger(n)) scores[k] = n; });
  const cm = (data && data.comments) || {};
  const comments = { strengths: clip(cm.strengths, 1000), growth: clip(cm.growth, 1000), recommendation: clip(cm.recommendation, 1000) };
  if (rel === "Manager") {
    const cf = Number(cm.cultureFit);
    comments.cultureFit = cf >= 1 && cf <= 5 ? cf : "";
    comments.verdict = VERDICTS.includes(cm.verdict) ? cm.verdict : "";
  }
  return { scores, comments };
}
export function validateSubmit(rel, tier, clean) {
  const need = criteriaFor(tier);
  if (need.some((c) => !clean.scores[c.id])) return "Please score every question first.";
  const c = clean.comments;
  if (!c.strengths || !c.growth || !c.recommendation) return "Please fill in all three written answers.";
  if (rel === "Manager" && (!c.verdict || !c.cultureFit)) return "Please choose a culture fit rating and an overall verdict.";
  return null;
}
