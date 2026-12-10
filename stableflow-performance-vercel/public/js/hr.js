import { api, esc, icon, avatar, badge, ring, bar, toast, drawer, bind, busy, fmtDate, daysLeft, f2, pageHead, relBadge, ratingTone, scoreColor, empty, tabs, go, session } from "./ui.js";

async function runNotify(q, type, btn) {
  let off = 0;
  for (;;) {
    const r = await api("hr.notify", { quarter: q, type, offset: off });
    if (btn) btn.textContent = `Emailing ${Math.min(r.next, r.total)} of ${r.total}...`;
    if (r.done) return r.total;
    off = r.next;
  }
}
const kpi = (c, ic, label, value, sub) => `<div class="c kpi"><div class="chip-i c-${c}">${icon(ic, 18)}</div><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div></div>`;
const STATUS_TONE = { Draft: "gray", Open: "mint", Closed: "amber", Published: "indigo" };
const stepper = (st) => { const i = ["Draft", "Open", "Closed", "Published"].indexOf(st); return `<div class="stepper">${["Draft", "Open", "Closed", "Published"].map((s, n) => `<div class="st ${n < i ? "d" : n === i ? "a" : ""}"><i>${n + 1}</i><span>${s}</span></div>`).join("")}</div>`; };

/* ---------------- HR overview ---------------- */
export async function overview({ el }) {
  const d = await api("hr.overview", {});
  if (!d.cycle) { el.innerHTML = pageHead("People & Culture / Overview", "HR dashboard") + `<section class="c pad">${empty("No cycle yet", "Create your first cycle to get started.")}<div class="center"><button class="b b-p" data-act="cyc">Create a cycle</button></div></section>`; bind(el, { click: { cyc: () => go("#/hr/cycles") } }); return; }
  const pct = d.total ? Math.round((d.done / d.total) * 100) : 0;
  const c = d.cycle;
  el.innerHTML = `${pageHead("People & Culture / Overview", "HR dashboard", `${esc(c.quarter)}${c.deadline ? ", due " + esc(fmtDate(c.deadline)) : ""}${c.status === "Open" && c.daysLeft !== null ? (c.daysLeft >= 0 ? `, ${c.daysLeft} day${c.daysLeft === 1 ? "" : "s"} left` : ", deadline passed") : ""}`,
    c.status === "Open" ? `<button class="b b-p" data-act="remind">Remind everyone pending</button>` : "")}
  <section class="c pad">${stepper(c.status)}</section>
  <div class="g4">
    ${kpi("indigo", "check", "Reviews submitted", `${d.done}<small> / ${d.total}</small>`, pct + "% complete")}
    ${kpi("amber", "clock", "Still pending", d.total - d.done, `${d.behind.length ? d.behind.length + " people behind" : "Nobody behind"}`)}
    ${kpi("coral", "msg", "Open challenges", d.challenges, d.challenges ? "Waiting for a reply" : "All clear")}
    ${kpi("mint", "target", "Goals to confirm", d.goals.submitted, `${d.goals.verified} confirmed`)}
  </div>
  <div class="split">
    <section class="c pad"><div class="c-h"><h3>Who is behind</h3><small>${d.behind.length} shown</small></div>
      ${d.behind.length ? d.behind.map((b) => `<div class="row">${avatar(b.name, 38)}<div class="grow"><b>${esc(b.name)}</b></div>${badge(b.pending + " pending", "amber")}</div>`).join("") : empty("Everyone is up to date")}</section>
    <section class="c pad"><div class="c-h"><h3>Progress by type</h3></div><div class="ring-row">${ring({ pct, color: "var(--indigo)", sub: "done" })}<div class="grow">${d.byRel.map((r) => `<div class="lg"><span>${r.rel === "Report" ? "Upward" : r.rel}</span><b>${r.done}/${r.total}</b></div>${bar(r.total ? (r.done / r.total) * 100 : 0, "var(--indigo)")}`).join("")}</div></div></section>
  </div>
  ${d.depts.length ? `<section class="c pad"><div class="c-h"><h3>Average score by department</h3><small>Before publishing, this is a preview</small></div>${d.depts.map((x) => `<div class="lg"><span>${esc(x.dept)} <small class="muted">(${x.n})</small></span><b>${f2(x.avg)}</b></div>${bar((x.avg / 5) * 100, scoreColor(x.avg))}`).join("")}</section>` : ""}
  ${d.lowData ? `<section class="c pad callout warn"><div class="grow"><b>${d.lowData} ${d.lowData === 1 ? "person has" : "people have"} thin review data</b><small>No manager review and fewer than 2 peers. Check them in Calibration.</small></div><button class="b b-g b-s" data-act="cal">Open calibration</button></section>` : ""}`;
  bind(el, { click: { cal: () => go("#/hr/calibration"), remind: (b) => busy(b, "Emailing...", async () => { try { const n = await runNotify(c.quarter, "reminder", b); toast(`Reminders sent to ${n} people.`); } catch (e) { toast(e.message, "bad"); } }) } });
}

/* ---------------- cycles ---------------- */
const WEIGHTS = [["W_MANAGER", "Manager reviews"], ["W_PEER", "Peer reviews"], ["W_REPORTS", "Direct-report reviews"], ["W_GOALS", "Goals (confirmed)"], ["W_SELF", "Self review"]];
export async function cycles({ el }) {
  const d = await api("hr.cycles", {});
  const y = new Date().getFullYear(), qn = Math.floor(new Date().getMonth() / 3) + 1;
  const inTwo = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const card = (c) => {
    const pct = c.assignments ? (c.submitted / c.assignments) * 100 : 0;
    const act = c.status === "Draft" ? `<button class="b b-g" data-act="gen" data-q="${esc(c.quarter)}">Generate assignments</button><button class="b b-p" data-act="open" data-q="${esc(c.quarter)}" ${c.assignments ? "" : "disabled"}>Open and email everyone</button>`
      : c.status === "Open" ? `<button class="b b-g" data-act="remind" data-q="${esc(c.quarter)}">Send reminders</button><button class="b b-g" data-act="gen" data-q="${esc(c.quarter)}">Add missing assignments</button><button class="b b-g" data-act="deadline" data-q="${esc(c.quarter)}" data-d="${esc(c.deadline)}">Change deadline</button><button class="b b-p" data-act="close" data-q="${esc(c.quarter)}">Close cycle</button>`
      : `<button class="b b-p" data-act="cal" data-q="${esc(c.quarter)}">Open calibration</button>`;
    return `<section class="c pad"><div class="c-h"><div><h3>${esc(c.quarter)}</h3><small>Deadline ${esc(fmtDate(c.deadline))}</small></div>${badge(c.status, STATUS_TONE[c.status])}</div>${stepper(c.status)}
      <div class="lg"><span>Reviews submitted</span><b>${c.submitted} of ${c.assignments}</b></div>${bar(pct, "var(--indigo)")}<div class="btnrow">${act}</div></section>`;
  };
  el.innerHTML = `${pageHead("People & Culture / Cycles", "Review cycles", "Create a cycle, generate the pairings, open it, then close and calibrate.")}
  <section class="c pad"><div class="c-h"><h3>New cycle</h3></div><div class="form-row">
    <div class="fld"><label for="nq">Quarter</label><select class="in" id="nq">${[1, 2, 3, 4].map((n) => `<option ${n === qn ? "selected" : ""}>Q${n}</option>`).join("")}</select></div>
    <div class="fld"><label for="ny">Year</label><input class="in" id="ny" type="number" value="${y}"></div>
    <div class="fld"><label for="nd">Reviews due by</label><input class="in" id="nd" type="date" value="${inTwo}"></div>
    <button class="b b-p" data-act="create">Create cycle</button></div></section>
  ${d.cycles.length ? d.cycles.map(card).join("") : `<section class="c pad">${empty("No cycles yet", "Create one above.")}</section>`}
  <section class="c pad"><div class="c-h"><h3>Scoring and rules</h3><small>Weights are relative. Missing parts are re-balanced.</small></div>
    <div class="g3 tight">${WEIGHTS.map(([k, l]) => `<div class="fld"><label for="s-${k}">${l}</label><input class="in" id="s-${k}" type="number" min="0" step="5" value="${d.settings[k]}"></div>`).join("")}
    <div class="fld"><label for="s-MIN_ANON">Min. responses to show peer or report feedback</label><input class="in" id="s-MIN_ANON" type="number" min="2" max="10" value="${d.settings.MIN_ANON}"></div>
    <div class="fld"><label for="s-PEERS_PER_PERSON">Peer reviewers per person</label><input class="in" id="s-PEERS_PER_PERSON" type="number" min="1" max="6" value="${d.settings.PEERS_PER_PERSON}"></div></div>
    <button class="b b-p" data-act="saveset">Save rules</button></section>`;
  const wrap = (b, label, fn) => busy(b, label, async () => { try { await fn(); } catch (e) { toast(e.message, "bad"); } });
  bind(el, { click: {
    create: (b) => wrap(b, "Creating...", async () => { await api("hr.cycle.create", { quarter: `${el.querySelector("#nq").value} ${el.querySelector("#ny").value}`, deadline: el.querySelector("#nd").value }); toast("Cycle created."); cycles({ el }); }),
    gen: (b) => wrap(b, "Generating...", async () => { const r = await api("hr.cycle.generate", { quarter: b.dataset.q }); toast(r.added ? `${r.added} new review assignments added.` : "Nothing new to add. Everyone is covered."); cycles({ el }); }),
    open: (b) => { if (!confirm(`Open ${b.dataset.q} and email everyone their reviews?`)) return; wrap(b, "Opening...", async () => { await api("hr.cycle.open", { quarter: b.dataset.q }); const n = await runNotify(b.dataset.q, "open", b); toast(`Cycle open. ${n} people emailed.`); cycles({ el }); }); },
    remind: (b) => wrap(b, "Emailing...", async () => { const n = await runNotify(b.dataset.q, "reminder", b); toast(`Reminders sent to ${n} people.`); cycles({ el }); }),
    close: (b) => { if (!confirm(`Close ${b.dataset.q}? People will no longer be able to submit reviews.`)) return; wrap(b, "Closing...", async () => { await api("hr.cycle.close", { quarter: b.dataset.q }); toast("Cycle closed. Time to calibrate."); cycles({ el }); }); },
    deadline: (b) => { const dr = drawer("Change deadline", `<div class="fld"><label for="dd">New deadline</label><input class="in" id="dd" type="date" value="${esc(b.dataset.d)}"></div><button class="b b-p wide" data-act="ok">Save</button>`);
      bind(dr.el, { click: { ok: (x) => wrap(x, "Saving...", async () => { await api("hr.cycle.deadline", { quarter: b.dataset.q, deadline: dr.el.querySelector("#dd").value }); dr.close(); toast("Deadline updated."); cycles({ el }); }) } }); },
    cal: () => go("#/hr/calibration"),
    saveset: (b) => wrap(b, "Saving...", async () => { const body = {}; [...WEIGHTS.map((w) => w[0]), "MIN_ANON", "PEERS_PER_PERSON"].forEach((k) => { body[k] = el.querySelector("#s-" + k).value; }); await api("hr.settings.save", body); toast("Rules saved."); })
  } });
}

/* ---------------- people + person drawer ---------------- */
export async function openPerson(email, { tab = "profile", quarter = null, people = null, after = () => {} } = {}) {
  const isNew = !email;
  const roster = people || (await api("hr.people")).people;
  const p = isNew ? { name: "", email: "", role: "", dept: "", tier: "Team Member", lead: "", access: "employee", active: true } : roster.find((x) => x.email === email);
  if (!p) return toast("Person not found", "bad");
  const dr = drawer(isNew ? "Add person" : p.name, `<div class="empty sm"><p>Loading...</p></div>`);
  let detail = null, cur = isNew ? "profile" : tab;
  const depts = [...new Set(roster.map((x) => x.dept).filter(Boolean))];
  const isAdmin = !!(session.me && session.me.access === "admin");
  const fld = (id, label, val, type = "text", extra = "") => `<div class="fld"><label for="p-${id}">${label}</label><input class="in" id="p-${id}" type="${type}" value="${esc(val)}" ${extra}></div>`;
  const sel = (id, label, opts, val) => `<div class="fld"><label for="p-${id}">${label}</label><select class="in" id="p-${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`;

  const profile = () => `<div class="form-grid">${fld("name", "Full name", p.name)}${fld("email", "Work email", p.email, "email")}${fld("role", "Job title", p.role)}
    <div class="fld"><label for="p-dept">Department</label><input class="in" id="p-dept" list="dl" value="${esc(p.dept)}"><datalist id="dl">${depts.map((d) => `<option value="${esc(d)}">`).join("")}</datalist></div>
    ${sel("tier", "Tier", ["Senior Management", "Lead", "Team Member", "Intern", "Volunteer"].map((t) => [t, t]), p.tier)}
    ${sel("lead", "Direct lead", [["", "None"], ...roster.filter((x) => x.active && x.email !== p.email).map((x) => [x.name, x.name])], p.lead)}
    ${sel("access", "Access", [["employee", "Employee"], ["hr", "HR"], ["admin", "Admin"]], p.access).replace("<select ", isAdmin ? "<select " : "<select disabled ")}
    <div class="fld"><label for="p-active">Status</label><select class="in" id="p-active"><option value="1" ${p.active ? "selected" : ""}>Active</option><option value="0" ${p.active ? "" : "selected"}>Inactive (can't sign in)</option></select></div></div>
    <button class="b b-p wide" data-act="savep">${isNew ? "Add to roster" : "Save changes"}</button>`;

  const scores = () => {
    if (!detail.quarter || !detail.scores) return empty("No scores yet", "Scores appear once reviews come in.");
    const s = detail.scores, locked = detail.cycleStatus === "Open";
    const line = (l, v, n, c) => `<div class="lg"><span>${l}${n !== undefined ? ` <small class="muted">(${n} ${n === 1 ? "response" : "responses"})</small>` : ""}</span><b>${f2(v)}</b></div>${bar(v ? (v / 5) * 100 : 0, `var(--${c})`)}`;
    const g = detail.goals;
    return `<div class="ring-row">${ring({ pct: s.final ? (s.final / 5) * 100 : 0, color: scoreColor(s.final), value: f2(s.final), sub: "final", size: 112 })}<div class="grow"><small class="eyebrow">${esc(detail.quarter)}</small><div>${s.final !== null ? badge(s.rating, ratingTone(s.rating)) : ""} ${s.lowData ? badge("Thin data", "coral") : ""}</div><small class="muted">Raw ${f2(s.raw)}, adjustment ${s.adjustment >= 0 ? "+" : ""}${s.adjustment}</small></div></div>
    ${line("Manager", s.manager, s.managerCount, "indigo")}${line("Peers", s.peer, s.peerCount, "violet")}${line("Direct reports", s.reports, s.reportCount, "mint")}${line("Goals (confirmed)", s.goals, undefined, "amber")}${line("Self", s.self, undefined, "coral")}
    <div class="box"><b>Goals</b>${g ? `<small>${g.completed} of ${g.assigned} completed, ${g.inProgress} in progress. ${badge(g.status, g.status === "Verified" ? "mint" : "amber")}</small>${g.status === "Submitted" ? `<div class="btnrow"><button class="b b-ok b-s" data-act="gok">Confirm</button><button class="b b-no b-s" data-act="gno">Send back</button></div>` : ""}` : `<small class="muted">Not entered.</small>`}</div>
    <div class="box"><b>Calibration adjustment</b><small class="muted">Add or remove up to 1.00 point. A reason is required and logged.${locked ? " Close the cycle first." : ""}</small>
      <div class="form-row"><div class="fld"><label for="adj">Adjustment</label><input class="in" id="adj" type="number" min="-1" max="1" step="0.05" value="${s.adjustment}" ${locked ? "disabled" : ""}></div><div class="fld grow"><label for="rsn">Reason</label><input class="in" id="rsn" value="${esc(s.reason)}" ${locked ? "disabled" : ""}></div></div>
      <button class="b b-p wide" data-act="adj" ${locked ? "disabled" : ""}>Save adjustment</button></div>
    <small class="muted">They owe ${detail.duty.total} reviews and have submitted ${detail.duty.done}.</small>`;
  };
  const feedback = () => {
    if (!detail.quarter) return empty("No feedback yet");
    const name = { Manager: "From manager", Peer: "From peers", Report: "From direct reports", Self: "Self" };
    return Object.entries(detail.feedback).map(([k, list]) => `<div class="box"><b>${name[k]}</b>${list.length ? list.map((f) => `<div class="fb"><div><small class="eyebrow">Does well</small><p>${esc(f.strengths)}</p></div><div><small class="eyebrow">Could grow</small><p>${esc(f.growth)}</p></div><div><small class="eyebrow">Recommendation</small><p>${esc(f.recommendation)}</p></div>${f.verdict ? `<div class="chips">${badge("Verdict: " + f.verdict, f.verdict === "Promote" ? "mint" : f.verdict === "Offboard" ? "red" : f.verdict === "Develop" ? "amber" : "indigo")}${badge("Culture fit " + f.cultureFit + "/5", "violet")}</div>` : ""}</div>`).join("") : `<small class="muted">None yet.</small>`}</div>`).join("") + `<small class="muted">Reviewer names are never stored on feedback. Only People &amp; Culture sees verdicts.</small>`;
  };
  async function paint() {
    if (cur !== "profile" && !detail) { try { detail = await api("hr.person.detail", { email: p.email, quarter }); } catch (e) { dr.el.innerHTML = `<div class="err">${esc(e.message)}</div>`; return; } }
    dr.el.innerHTML = `${isNew ? "" : `<div class="dr-who">${avatar(p.name, 56)}<div class="grow"><b>${esc(p.name)}</b><small>${esc(p.role)}${p.dept ? " · " + esc(p.dept) : ""}</small></div><button class="lnk" data-act="oprofile">Open profile</button></div>${tabs([["profile", "Profile"], ["scores", "Scores"], ["fb", "Feedback"]], cur)}`}<div class="dr-pane">${cur === "profile" ? profile() : cur === "scores" ? scores() : feedback()}</div>`;
  }
  const wrap = (b, label, fn) => busy(b, label, async () => { try { await fn(); } catch (e) { toast(e.message, "bad"); } });
  bind(dr.el, { click: {
    tab: (b) => { cur = b.dataset.k; paint(); },
    oprofile: () => { dr.close(); go("#/profile/" + encodeURIComponent(p.email)); },
    savep: (b) => wrap(b, "Saving...", async () => { const v = (i) => dr.el.querySelector("#p-" + i).value;
      await api("hr.person.save", { original: isNew ? null : p.email, fields: { name: v("name"), email: v("email"), role: v("role"), dept: v("dept"), tier: v("tier"), lead: v("lead"), access: v("access"), active: v("active") === "1" } });
      dr.close(); toast(isNew ? "Added to the roster." : "Saved."); after(); }),
    adj: (b) => wrap(b, "Saving...", async () => { await api("hr.calibration.save", { quarter: detail.quarter, email: p.email, adjustment: dr.el.querySelector("#adj").value, reason: dr.el.querySelector("#rsn").value }); toast("Adjustment saved."); detail = null; await paint(); after(); }),
    gok: (b) => wrap(b, "...", async () => { await api("team.verify", { quarter: detail.quarter, email: p.email, decision: "confirm" }); toast("Goals confirmed."); detail = null; await paint(); after(); }),
    gno: () => { const note = prompt("What should they change?"); if (!note) return; api("team.verify", { quarter: detail.quarter, email: p.email, decision: "reject", note }).then(() => { toast("Sent back."); detail = null; paint(); after(); }).catch((e) => toast(e.message, "bad")); }
  } });
  paint();
}

export async function people({ el }) {
  const d = await api("hr.people", {});
  let term = "";
  const list = () => d.people.filter((p) => !term || (p.name + p.email + p.dept + p.role).toLowerCase().includes(term));
  const rowsHtml = () => list().map((p) => `<tr class="click ${p.active ? "" : "off"}" data-act="open" data-e="${esc(p.email)}"><td><div class="who">${avatar(p.name, 36)}<div><b>${esc(p.name)}</b><small>${esc(p.role)}</small></div></div></td><td>${esc(p.dept)}</td><td>${badge(p.tier, "gray")}</td><td>${esc(p.lead || "-")}</td><td>${p.access === "employee" ? "Employee" : badge(p.access === "hr" ? "HR" : "Admin", "coral")}</td><td>${p.active ? (p.pending ? badge(p.pending + " pending", "amber") : badge("Active", "mint")) : badge("Inactive", "gray")}</td></tr>`).join("") || `<tr><td colspan="6">${empty("No one matches")}</td></tr>`;
  el.innerHTML = `${pageHead("People & Culture / People", "People", `${d.people.filter((p) => p.active).length} active. Click a person to edit, see scores or feedback.`, `<button class="b b-p" data-act="add">${icon("plus", 16)} Add person</button>`)}
  <section class="c pad"><div class="searchbar">${icon("search", 16)}<input class="in" id="srch" data-in="s" placeholder="Search name, email, department" aria-label="Search people"></div>
  <div class="tw"><table class="t"><thead><tr><th>Person</th><th>Department</th><th>Tier</th><th>Lead</th><th>Access</th><th>Status</th></tr></thead><tbody id="tb">${rowsHtml()}</tbody></table></div></section>`;
  const reload = () => people({ el });
  bind(el, { click: { open: (r) => openPerson(r.dataset.e, { people: d.people, after: reload }), add: () => openPerson(null, { people: d.people, after: reload }) },
    input: { s: (i) => { term = i.value.trim().toLowerCase(); el.querySelector("#tb").innerHTML = rowsHtml(); } } });
}

/* ---------------- calibration ---------------- */
export async function calibration({ el }) {
  let q = null;
  async function load() {
    const d = await api("hr.calibration", { quarter: q });
    if (!d.cycle) { el.innerHTML = pageHead("People & Culture / Calibration", "Calibration") + `<section class="c pad">${empty("Nothing to calibrate yet", "Close a cycle first.")}</section>`; return; }
    q = d.cycle.quarter;
    const flags = (x) => `${x.lowData ? badge("Thin data", "coral") : ""}${x.goalsStatus === "Submitted" ? badge("Goals unconfirmed", "amber") : ""}${x.goalsStatus === "None" ? badge("No goals", "gray") : ""}`;
    const open = d.cycle.status === "Open";
    el.innerHTML = `${pageHead("People & Culture / Calibration", "Calibration", `${esc(q)} is ${esc(d.cycle.status.toLowerCase())}. Click a person to adjust, with a reason.`,
      `<div class="seg">${d.cycles.map((x) => `<button class="${x === q ? "on" : ""}" data-act="q" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>${d.cycle.status === "Closed" ? `<button class="b b-p" data-act="pub">Publish results</button>` : ""}`)}
    ${open ? `<section class="c pad callout warn"><div class="grow"><b>This cycle is still open</b><small>Scores are a live preview. Close the cycle before adjusting or publishing.</small></div></section>` : ""}
    <section class="c pad"><div class="tw"><table class="t"><thead><tr><th>Person</th><th>Manager</th><th>Peers</th><th>Reports</th><th>Goals</th><th>Self</th><th>Adj.</th><th>Final</th><th>Flags</th></tr></thead><tbody>
      ${d.list.map((x) => `<tr class="click" data-act="open" data-e="${esc(x.email)}"><td><div class="who">${avatar(x.name, 34)}<div><b>${esc(x.name)}</b><small>${esc(x.tier)}</small></div></div></td><td>${f2(x.manager)}</td><td>${f2(x.peer)} <small class="muted">${x.peerCount}</small></td><td>${f2(x.reports)}</td><td>${f2(x.goals)}</td><td>${f2(x.self)}</td><td>${x.adjustment ? (x.adjustment > 0 ? "+" : "") + x.adjustment : "-"}</td>
      <td><b style="color:${scoreColor(x.final)}">${f2(x.final)}</b> ${x.final !== null ? badge(x.rating.split(" ")[0], ratingTone(x.rating)) : ""}</td><td class="flags">${flags(x)}</td></tr>`).join("")}</tbody></table></div></section>`;
    bind(el, { click: {
      q: (b) => { q = b.dataset.q; load(); },
      open: (r) => openPerson(r.dataset.e, { tab: "scores", quarter: q, after: load }),
      pub: (b) => { if (!confirm(`Publish ${q} results to everyone and email them? Employees will see their scorecards immediately.`)) return;
        busy(b, "Publishing...", async () => { try { const r = await api("hr.calibration.publish", { quarter: q }); await runNotify(q, "published", b); toast(`Published for ${r.published} people. Emails sent.`); load(); } catch (e) { toast(e.message, "bad"); } }); } } });
  }
  await load();
}

/* ---------------- challenges ---------------- */
export async function challenges({ el }) {
  let tab = "open";
  async function load() {
    const d = await api("hr.challenges", {});
    const open = d.items.filter((i) => i.status === "Open"), done = d.items.filter((i) => i.status !== "Open");
    const list = tab === "open" ? open : done;
    el.innerHTML = `${pageHead("People & Culture / Challenges", "Challenges", "Employees can challenge a score or feedback after results are published. To change a score, adjust it in Calibration, then reply here.")}
    ${tabs([["open", `Open (${open.length})`], ["done", `Closed (${done.length})`]], tab)}
    <section class="c pad">${list.length ? list.map((c) => `<div class="row top">${avatar(c.name, 42)}<div class="grow"><b>${esc(c.name)}</b> <small class="muted">${esc(c.quarter)} · ${esc(c.section)} · ${esc(fmtDate(c.at))}</small><p>${esc(c.reason)}</p>${c.note ? `<div class="reply"><small class="eyebrow">Your reply</small><p>${esc(c.note)}</p></div>` : ""}</div>
      ${c.status === "Open" ? `<div class="stack"><button class="b b-p b-s" data-act="res" data-id="${c.id}" data-s="Resolved" data-n="${esc(c.name)}">Resolve</button><button class="b b-g b-s" data-act="res" data-id="${c.id}" data-s="Declined" data-n="${esc(c.name)}">Decline</button></div>` : badge(c.status, c.status === "Resolved" ? "mint" : "gray")}</div>`).join("") : empty(tab === "open" ? "No open challenges" : "Nothing closed yet")}</section>`;
    bind(el, { click: {
      tab: (b) => { tab = b.dataset.k; load(); },
      res: (b) => { const dr = drawer(`${b.dataset.s}: ${b.dataset.n}`, `<p class="muted">Your reply is emailed to them. Explain what you decided and why.</p><div class="fld"><label for="rn">Reply</label><textarea class="in" id="rn" rows="5"></textarea></div><button class="b b-p wide" data-act="go">Send reply</button>`);
        bind(dr.el, { click: { go: (x) => busy(x, "Sending...", async () => { try { await api("hr.challenge.resolve", { id: b.dataset.id, status: b.dataset.s, note: dr.el.querySelector("#rn").value }); dr.close(); toast("Reply sent."); load(); } catch (e) { toast(e.message, "bad"); } }) } }); } } });
  }
  await load();
}
