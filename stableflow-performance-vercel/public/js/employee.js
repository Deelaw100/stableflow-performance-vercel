import { api, esc, icon, avatar, badge, ring, lineChart, bar, toast, drawer, bind, busy, fmtDate, daysLeft, f2, pageHead, relBadge, ratingTone, scoreColor, empty, tabs, go, bigAvatar, banner } from "./ui.js";

const kpi = (c, ic, label, value, sub) => `<div class="c kpi"><div class="chip-i c-${c}">${icon(ic, 18)}</div><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div></div>`;
const reviewRow = (it) => {
  const pct = it.total ? Math.round((it.answered / it.total) * 100) : 0;
  const done = it.status === "Submitted";
  return `<div class="row">${avatar(it.reviewee, 44)}<div class="grow"><b>${esc(it.reviewee)}</b><small>${esc(it.role)}${it.dept ? " · " + esc(it.dept) : ""}</small>${done ? "" : `<div class="mini">${bar(pct)}<small>${it.answered} of ${it.total} answered</small></div>`}</div>${relBadge(it.relationship)}${done ? badge("Done", "mint") : `<button class="b b-p b-s" data-act="open" data-id="${it.id}">${it.answered ? "Continue" : "Start"}</button>`}</div>`;
};
const countdown = (cy) => { const l = cy && cy.status === "Open" ? daysLeft(cy.deadline) : null; return l === null ? "" : l >= 0 ? `${l} day${l === 1 ? "" : "s"} left` : "deadline passed"; };

/* ---------------- overview ---------------- */
export async function overview({ me, el }) {
  const d = await api("home");
  const rv = d.reviews, g = d.goals;
  const gp = g && g.assigned ? Math.round((g.completed / g.assigned) * 100) : 0;
  const h = new Date().getHours();
  const hi = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const left = rv ? rv.total - rv.done : 0;
  const pf = d.profile || { completeness: null, avatarVer: 0, bannerVer: 0 };
  el.innerHTML = `
  ${pageHead("Overview", `${hi}, ${esc(me.name.split(" ")[0])}`, d.cycle ? `${esc(d.cycle.quarter)} is ${esc(d.cycle.status.toLowerCase())}${countdown(d.cycle) ? ", " + countdown(d.cycle) : ""}.` : "No review cycle has started yet.")}
  <section class="c prof compact">${banner(me.name, me.email, pf.bannerVer)}<div class="prof-b"><div class="pav">${bigAvatar(me.name, me.email, pf.avatarVer, 88)}</div>
    <div class="prof-n"><h2>${esc(me.name)}</h2><small>${esc(me.role || "Team member")}</small>
      <div class="chips" style="margin-top:10px">${me.dept ? badge(me.dept, "indigo") : ""}${me.tier ? badge(me.tier, "mint") : ""}${me.lead ? badge("Lead: " + me.lead, "amber") : ""}${me.access !== "employee" ? badge(me.access === "hr" ? "HR" : "Admin", "coral") : ""}</div></div>
    <div class="prof-a"><a class="b b-g b-s" href="#/profile">${icon("user", 15)} View profile</a></div></div></section>
  ${pf.completeness !== null && pf.completeness < 100 ? `<section class="c pad nudge">${ring({ pct: pf.completeness, size: 64, stroke: 9, color: "var(--coral)", value: pf.completeness + "%" })}<div class="grow"><b>Finish your profile</b><small>Add a photo, a banner and a short bio so your team knows who you are.</small></div><a class="b b-p b-s" href="#/profile/edit">Complete profile</a></section>` : ""}
  <div class="g4">
    ${kpi("indigo", "check", "Reviews to do", rv ? left : "-", rv ? `${rv.done} of ${rv.total} done` : "No open cycle")}
    ${kpi("mint", "star", "Latest score", d.latest ? `${f2(d.latest.final)}<small> / 5</small>` : "-", d.latest ? esc(d.latest.rating) : "Shows after results publish")}
    ${kpi("amber", "target", "Goals completed", g && g.assigned ? gp + "%" : "-", g && g.assigned ? `${g.completed} of ${g.assigned}` : "Not entered yet")}
    ${kpi("coral", "chart", "Standing", d.latest && d.latest.band ? esc(d.latest.band) : "-", d.latest ? esc(d.latest.quarter) : "Company-wide")}
  </div>
  <div class="split">
    <section class="c pad"><div class="c-h"><h3>Performance trend</h3><small>Final score per quarter</small></div>${lineChart(d.trend.map((t) => ({ label: t.quarter, value: t.final })))}</section>
    <section class="c pad"><div class="c-h"><h3>Goals this quarter</h3>${g ? badge(g.status === "None" ? "Not started" : g.status, g.status === "Verified" ? "mint" : g.status === "Submitted" ? "amber" : "gray") : ""}</div>
      ${g && g.assigned ? `<div class="ring-row">${ring({ pct: gp, color: "var(--mint)", sub: "done" })}<div class="grow">
        <div class="lg"><span>Completed</span><b>${g.completed}</b></div>${bar((g.completed / g.assigned) * 100, "var(--mint)")}
        <div class="lg"><span>In progress</span><b>${g.inProgress}</b></div>${bar((g.inProgress / g.assigned) * 100, "var(--amber)")}
        <div class="lg"><span>Assigned</span><b>${g.assigned}</b></div></div></div>` : `<p class="muted">Add your assigned, completed and in-progress numbers so they count toward your review.</p>`}
      <button class="b b-g b-s" data-act="goals">${g && g.assigned ? "Open goals" : "Enter goals"}</button></section>
  </div>
  ${d.toVerify ? `<section class="c pad callout"><div class="grow"><b>${d.toVerify} goal submission${d.toVerify === 1 ? "" : "s"} waiting for your check</b><small>They only count once you confirm them.</small></div><button class="b b-p b-s" data-act="team">Check now</button></section>` : ""}
  <section class="c pad"><div class="c-h"><h3>Next up</h3>${rv ? `<a class="lnk" href="#/reviews">All reviews</a>` : ""}</div>
    ${rv && rv.items.length ? rv.items.map(reviewRow).join("") : empty(rv ? "You're all caught up" : "No reviews right now", rv ? "Every review for this cycle is submitted." : "You'll get an email when the next cycle opens.")}</section>`;
  bind(el, { click: { open: (t) => go("#/review/" + t.dataset.id), goals: () => go("#/goals"), team: () => go("#/team") } });
}

/* ---------------- my reviews ---------------- */
export async function reviews({ el }) {
  const d = await api("reviews");
  if (!d.cycle) { el.innerHTML = pageHead("My space / Reviews", "My reviews") + `<section class="c pad">${empty("No review cycle is open", "You'll get an email as soon as one starts.")}</section>`; return; }
  const todo = d.items.filter((i) => i.status !== "Submitted"), done = d.items.filter((i) => i.status === "Submitted");
  const pct = d.items.length ? Math.round((done.length / d.items.length) * 100) : 0;
  el.innerHTML = `${pageHead("My space / Reviews", "My reviews", `${esc(d.cycle.quarter)}, due ${esc(fmtDate(d.cycle.deadline))}. Your answers save as you go.`)}
  <section class="c pad ring-row">${ring({ pct, color: "var(--indigo)", sub: "done" })}<div class="grow"><h3>${done.length} of ${d.items.length} submitted</h3><p class="muted">${todo.length ? `${todo.length} to go. Each takes about 6 minutes. Peer and report reviews are anonymous.` : "All done. Thank you."}</p></div></section>
  <section class="c pad"><div class="c-h"><h3>To do</h3><small>${todo.length}</small></div>${todo.length ? todo.map(reviewRow).join("") : empty("Nothing left to do")}</section>
  ${done.length ? `<section class="c pad"><div class="c-h"><h3>Submitted</h3><small>${done.length}</small></div>${done.map(reviewRow).join("")}</section>` : ""}`;
  bind(el, { click: { open: (t) => go("#/review/" + t.dataset.id) } });
}

/* ---------------- the review flow (resumes anywhere) ---------------- */
const SHORT = { 1: "Well below", 2: "Partly", 3: "Meets", 4: "Exceeds", 5: "Top" };
const CONTEXT = { Self: "Your self-assessment", Manager: "Reviewing your direct report", Peer: "Reviewing a peer", Report: "Upward review of your lead" };
export async function review({ el, arg, onLeave }) {
  const d = await api("review.get", { id: arg });
  const crit = d.criteria, n = crit.length;
  const S = { scores: { ...(d.draft.scores || {}) }, comments: { ...(d.draft.comments || {}) }, step: 0 };
  S.step = crit.findIndex((c) => !S.scores[c.id]); if (S.step < 0) S.step = n;
  let t = null, dirty = false;
  const sv = (m, tone = "") => { const e = el.querySelector("#sv"); if (e) { e.textContent = m; e.className = "sv " + tone; } };
  const flush = async () => {
    clearTimeout(t); if (!dirty) return; dirty = false; sv("Saving...");
    try { await api("review.save", { id: arg, data: { scores: S.scores, comments: S.comments } }); sv("Saved", "ok"); }
    catch (e) { dirty = true; sv("Not saved. Check your connection.", "bad"); }
  };
  const queue = () => { dirty = true; sv("Unsaved changes"); clearTimeout(t); t = setTimeout(flush, 1500); };
  onLeave(flush);

  const header = () => `<div class="c pad rv-h">${avatar(d.reviewee.name, 52)}<div class="grow"><small class="eyebrow">${esc(CONTEXT[d.relationship] || "Review")}</small><h2>${esc(d.reviewee.name)}</h2><small>${esc(d.reviewee.role)}${d.reviewee.dept ? " · " + esc(d.reviewee.dept) : ""}</small></div><div class="rv-n"><b>${Math.min(S.step + 1, n + 1)}</b><small>of ${n + 1}</small></div></div>
    <div class="dots">${[...crit, 0].map((_, i) => `<i class="${i < S.step ? "d" : i === S.step ? "a" : ""}"></i>`).join("")}</div>`;
  const nav = (back, next, label, dis) => `<div class="nav2"><button class="b b-g" data-act="back" ${back ? "" : "disabled"}>Back</button><span id="sv" class="sv"></span><button class="b b-p" data-act="${next}" ${dis ? "disabled" : ""}>${label}</button></div>`;

  function paint() {
    let body;
    if (S.step < n) {
      const c = crit[S.step], cur = S.scores[c.id] || 0;
      body = `<div class="c pad rv"><small class="eyebrow">Question ${S.step + 1} of ${n}</small><h2>${esc(c.label)}</h2><p class="muted">${esc(c.desc)}</p>
        <div class="opts">${[1, 2, 3, 4, 5].map((s) => `<button class="sc ${cur === s ? "on" : ""}" data-act="pick" data-v="${s}"><b>${s}</b><small>${SHORT[s]}</small></button>`).join("")}</div>
        <div class="sel">${cur ? `<b>${cur}/5</b> ${esc(d.labels[cur])}` : "Pick a score to continue"}</div>
        ${nav(S.step > 0, "next", S.step === n - 1 ? "Continue to written feedback" : "Continue", !cur)}</div>`;
    } else {
      const c = S.comments, mgr = d.relationship === "Manager";
      const ta = (k, label, hint) => `<div class="fld"><label for="c-${k}">${label}</label><small class="muted">${hint}</small><textarea class="in" id="c-${k}" data-in="${k}" maxlength="1000" rows="4">${esc(c[k] || "")}</textarea></div>`;
      const radios = (name, opts) => `<div class="radios">${opts.map(([v, l, s]) => `<label class="rd ${String(c[name]) === String(v) ? "on" : ""}"><input type="radio" name="${name}" value="${v}" data-in="${name}" ${String(c[name]) === String(v) ? "checked" : ""}><span><b>${l}</b><small>${s}</small></span></label>`).join("")}</div>`;
      body = `<div class="c pad rv"><small class="eyebrow">Final step, written feedback</small><h2>In your own words</h2>
        ${ta("strengths", "What does this person do really well?", "Be specific. Name situations or results you have seen.")}
        ${ta("growth", "Where could they grow?", "Be constructive. Frame it as an opportunity.")}
        ${ta("recommendation", "Your recommendation", "A next step: a project, a skill, a responsibility.")}
        ${mgr ? `<div class="fld"><label>Culture and values fit</label>${radios("cultureFit", [[5, "Exceptional champion", "Lives the values visibly"], [4, "Strong fit", "Consistently shows them"], [3, "Good fit", "Mostly aligned"], [2, "Developing", "Needs coaching"], [1, "Poor fit", "Conflicts with values"]])}</div>
        <div class="fld"><label>Overall verdict</label><small class="muted">Only People &amp; Culture sees this. It is never shown to the person.</small>${radios("verdict", [["Promote", "Promote", "Ready for more"], ["Retain", "Retain", "Performing well"], ["Develop", "Develop", "Needs structured support"], ["Offboard", "Offboard", "Not the right fit"]])}</div>` : ""}
        ${nav(true, "submit", "Submit review", false)}</div>`;
    }
    el.innerHTML = `<div class="rv-wrap"><a class="lnk back" href="#/reviews">${icon("arrow", 14)} Back to my reviews</a>${header()}${body}</div>`;
  }
  paint();
  bind(el, {
    click: {
      pick: (b) => { S.scores[crit[S.step].id] = Number(b.dataset.v); queue(); paint(); },
      next: () => { flush(); S.step++; paint(); window.scrollTo(0, 0); },
      back: () => { flush(); S.step--; paint(); window.scrollTo(0, 0); },
      submit: (b) => busy(b, "Submitting...", async () => {
        try { await flush(); const r = await api("review.submit", { id: arg, data: { scores: S.scores, comments: S.comments } }); onLeave(null);
          toast(r.remaining ? `Review submitted. ${r.remaining} to go.` : "All reviews submitted. Thank you."); go("#/reviews"); }
        catch (e) { toast(e.message, "bad"); }
      })
    },
    input: { strengths: (i) => { S.comments.strengths = i.value; queue(); }, growth: (i) => { S.comments.growth = i.value; queue(); }, recommendation: (i) => { S.comments.recommendation = i.value; queue(); } },
    change: { cultureFit: (i) => { S.comments.cultureFit = Number(i.value); queue(); paint(); }, verdict: (i) => { S.comments.verdict = i.value; queue(); paint(); } }
  });
}

/* ---------------- appraisals ---------------- */
const COMPS = [["manager", "Manager", "indigo"], ["peer", "Peers", "violet"], ["reports", "Direct reports", "mint"], ["goals", "Goals", "amber"], ["self", "Self", "coral"]];
export async function appraisals({ el }) {
  let q = null, tab = "score";
  async function load() {
    const d = await api("appraisals", { quarter: q });
    if (!d.quarter) { el.innerHTML = pageHead("My space / Appraisals", "Appraisals") + `<section class="c pad">${empty("No published results yet", "Your scorecard and feedback appear here after People & Culture publishes the cycle.")}</section>`; return; }
    q = d.quarter;
    const s = d.score;
    const hide = { peer: d.counts.peer < d.minAnon, reports: d.counts.reports < d.minAnon };
    const comp = ([k, l, c]) => { const hidden = hide[k]; const v = s[k];
      return `<div class="c pad comp"><div class="c-h"><h3>${l}</h3>${hidden ? "" : `<b style="color:${scoreColor(v)}">${f2(v)}</b>`}</div>${hidden && v !== null ? `<small class="muted">Not enough responses to show this score without revealing who said what. It still counts toward your final.</small>` : v === null ? `<small class="muted">Not scored</small>` : bar((v / 5) * 100, `var(--${c})`)}</div>`; };
    const group = (title, list, section) => `<section class="c pad"><div class="c-h"><h3>${title}</h3>${list ? `<button class="b b-g b-s" data-act="challenge" data-s="${section}">Challenge</button>` : ""}</div>
      ${list === null ? `<small class="muted">Not enough responses yet to show this without revealing who wrote it.</small>` : list.length ? list.map((f) => `<div class="fb">
        <div><small class="eyebrow">Does well</small><p>${esc(f.strengths)}</p></div><div><small class="eyebrow">Could grow</small><p>${esc(f.growth)}</p></div><div><small class="eyebrow">Recommendation</small><p>${esc(f.recommendation)}</p></div></div>`).join("") : `<small class="muted">No responses.</small>`}</section>`;
    el.innerHTML = `${pageHead("My space / Appraisals", "Appraisals", "Private to you and People & Culture.", `<div class="seg">${d.quarters.map((x) => `<button class="${x === q ? "on" : ""}" data-act="q" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>`)}
    <section class="c pad hero-s"><div>${ring({ pct: (s.final / 5) * 100, size: 132, stroke: 11, color: scoreColor(s.final), value: f2(s.final), sub: "of 5" })}</div>
      <div class="grow"><small class="eyebrow">${esc(q)} final score</small><h2>${badge(s.rating, ratingTone(s.rating))}</h2>
      <p class="muted">${d.band ? `Standing: <b>${esc(d.band)}</b> across the company. ` : ""}${s.adjustment ? `People &amp; Culture adjusted your score by ${s.adjustment > 0 ? "+" : ""}${s.adjustment}. ` : ""}Final score blends manager, peer, direct-report, self and goal results.</p></div>
      <button class="b b-g b-s" data-act="challenge" data-s="Scorecard">Challenge score</button></section>
    ${tabs([["score", "Scorecard"], ["fb", "Feedback"], ["ch", `Challenges${d.challenges.length ? " (" + d.challenges.length + ")" : ""}`]], tab)}
    <div id="tabbody">${tab === "score" ? `<div class="g3">${COMPS.map(comp).join("")}</div><section class="c pad"><div class="c-h"><h3>Score history</h3></div>${lineChart(d.trend.map((t) => ({ label: t.quarter, value: t.final })))}</section>` :
      tab === "fb" ? group("From your manager", d.feedback.manager, "Manager feedback") + group("From peers (anonymous)", d.feedback.peer, "Peer feedback") + group("From your direct reports (anonymous)", d.feedback.reports, "Reports feedback") + group("Your self-assessment", d.feedback.self, "Other") :
      `<section class="c pad">${d.challenges.length ? d.challenges.map((c) => `<div class="row"><div class="grow"><b>${esc(c.section)}</b><small>${esc(c.reason)}</small>${c.note ? `<div class="reply"><small class="eyebrow">People &amp; Culture replied</small><p>${esc(c.note)}</p></div>` : ""}</div>${badge(c.status, c.status === "Open" ? "amber" : c.status === "Resolved" ? "mint" : "gray")}</div>`).join("") : empty("No challenges", "If something looks wrong, use a Challenge button.")}</section>`}</div>`;
    bind(el, { click: {
      q: (b) => { q = b.dataset.q; load(); },
      tab: (b) => { tab = b.dataset.k; load(); },
      challenge: (b) => {
        const dr = drawer("Challenge: " + b.dataset.s, `<p class="muted">This goes privately to People &amp; Culture. The reviewer stays anonymous. Say what looks wrong and why.</p><div class="fld"><label for="cr">Your note</label><textarea class="in" id="cr" rows="5" maxlength="800"></textarea></div><button class="b b-p wide" data-act="send">Send to People &amp; Culture</button>`);
        bind(dr.el, { click: { send: (x) => busy(x, "Sending...", async () => { try { await api("challenge.create", { quarter: q, section: b.dataset.s, reason: dr.el.querySelector("#cr").value }); dr.close(); toast("Sent. You'll get an email when it's reviewed."); tab = "ch"; load(); } catch (e) { toast(e.message, "bad"); } }) } });
      } } });
  }
  await load();
}

/* ---------------- goals ---------------- */
export async function goals({ el }) {
  const d = await api("goals.get", {});
  if (!d.quarter) { el.innerHTML = pageHead("My space / Goals", "Goals and tasks") + `<section class="c pad">${empty("No cycle yet", "Goals open when People & Culture starts a cycle.")}</section>`; return; }
  const locked = d.status === "Submitted" || d.status === "Verified";
  const tone = { Verified: "mint", Submitted: "amber", Rejected: "coral", Draft: "gray", None: "gray" }[d.status];
  const f = { assigned: d.assigned, completed: d.completed, inProgress: d.inProgress };
  const inp = (k, l, h) => `<div class="fld"><label for="g-${k}">${l}</label><small class="muted">${h}</small><input class="in" id="g-${k}" type="number" min="0" inputmode="numeric" value="${f[k]}" data-in="${k}" ${locked ? "disabled" : ""}></div>`;
  const pct = () => (f.assigned ? Math.round((f.completed / f.assigned) * 100) : 0);
  const side = () => `${ring({ pct: pct(), size: 130, stroke: 11, color: "var(--mint)", sub: "completed" })}<ul class="steps"><li class="${f.assigned ? "ok" : ""}">Numbers entered</li><li class="${d.status === "Submitted" || d.status === "Verified" ? "ok" : ""}">Submitted</li><li class="${d.status === "Verified" ? "ok" : ""}">Confirmed by ${esc(d.leadName || "your lead")}</li></ul>`;
  el.innerHTML = `${pageHead("My space / Goals", "Goals and tasks", `${esc(d.quarter)}. Confirmed numbers feed your review score.`, badge(d.status === "None" ? "Not started" : d.status, tone))}
  ${d.status === "Rejected" ? `<section class="c pad callout warn"><div class="grow"><b>${esc(d.leadName || "Your lead")} sent this back</b><small>${esc(d.leadNote)}</small></div></section>` : ""}
  ${d.status === "Submitted" ? `<section class="c pad callout"><div class="grow"><b>Waiting for ${esc(d.leadName || "your lead")} to confirm</b><small>You can't edit while it's being checked.</small></div></section>` : ""}
  ${d.status === "Verified" ? `<section class="c pad callout ok"><div class="grow"><b>Confirmed</b><small>These numbers are locked and count toward your score.</small></div></section>` : ""}
  <div class="split2"><section class="c pad"><div class="c-h"><h3>This quarter's numbers</h3></div>
    <div class="g3 tight">${inp("assigned", "Assigned", "OKRs and monthly tasks given to you")}${inp("completed", "Completed", "Fully done")}${inp("inProgress", "In progress", "Started, not done")}</div>
    <div class="fld"><label for="g-note">Note for your lead (optional)</label><textarea class="in" id="g-note" rows="3" maxlength="500" data-in="note" ${locked ? "disabled" : ""}>${esc(d.note)}</textarea></div>
    <div id="gerr" class="err hidden"></div>
    ${locked ? "" : `<div class="btnrow"><button class="b b-g" data-act="save">Save draft</button><button class="b b-p" data-act="submit">Submit for confirmation</button></div>`}</section>
  <aside class="c pad side-c" id="gside">${side()}</aside></div>
  ${d.history.length ? `<section class="c pad"><div class="c-h"><h3>Earlier quarters</h3></div>${d.history.map((h) => `<div class="row"><div class="grow"><b>${esc(h.quarter)}</b><small>${h.completed} of ${h.assigned} completed</small></div>${badge(h.status, h.status === "Verified" ? "mint" : "gray")}</div>`).join("")}</section>` : ""}`;
  const send = (b, submit) => busy(b, submit ? "Submitting..." : "Saving...", async () => {
    const err = el.querySelector("#gerr"); err.classList.add("hidden");
    try { await api("goals.save", { quarter: d.quarter, assigned: f.assigned, completed: f.completed, inProgress: f.inProgress, note: el.querySelector("#g-note").value, submit }); toast(submit ? `Submitted. ${d.leadName || "Your lead"} has been emailed.` : "Draft saved."); if (submit) goals({ el }); }
    catch (e) { err.textContent = e.message; err.classList.remove("hidden"); }
  });
  const upd = (k) => (i) => { f[k] = Math.max(0, Math.floor(Number(i.value) || 0)); el.querySelector("#gside").innerHTML = side(); };
  bind(el, { click: { save: (b) => send(b, false), submit: (b) => send(b, true) }, input: { assigned: upd("assigned"), completed: upd("completed"), inProgress: upd("inProgress"), note: () => {} } });
}

/* ---------------- my team (goal checks) ---------------- */
export async function team({ el }) {
  const d = await api("team.list", {});
  const wait = d.items.filter((i) => i.status === "Submitted").length;
  el.innerHTML = `${pageHead("My space / My team", "My team", `${esc(d.quarter || "")}. Confirm goal numbers so they count toward each review.`)}
  <section class="c pad"><div class="c-h"><h3>Direct reports</h3>${wait ? badge(wait + " waiting", "amber") : ""}</div>
  ${d.items.length ? `<div class="tw"><table class="t"><thead><tr><th>Person</th><th>Assigned</th><th>Done</th><th>In progress</th><th>Status</th><th></th></tr></thead><tbody>${d.items.map((i) => `<tr><td><div class="who">${avatar(i.name, 34)}<div><b>${esc(i.name)}</b><small>${esc(i.role)}</small></div></div></td><td>${i.assigned}</td><td>${i.completed}</td><td>${i.inProgress}</td><td>${badge(i.status === "None" ? "Not entered" : i.status, i.status === "Verified" ? "mint" : i.status === "Submitted" ? "amber" : "gray")}</td>
    <td class="act">${i.status === "Submitted" ? `<button class="b b-ok b-s" data-act="ok" data-e="${esc(i.email)}">Confirm</button><button class="b b-no b-s" data-act="no" data-e="${esc(i.email)}">Send back</button>` : ""}</td></tr>${i.note && i.status === "Submitted" ? `<tr class="sub"><td colspan="6"><small class="muted">Note: ${esc(i.note)}</small></td></tr>` : ""}`).join("")}</tbody></table></div>` : empty("No direct reports", "People who list you as their lead appear here.")}</section>`;
  bind(el, { click: {
    ok: (b) => busy(b, "...", async () => { try { await api("team.verify", { quarter: d.quarter, email: b.dataset.e, decision: "confirm" }); toast("Confirmed."); team({ el }); } catch (e) { toast(e.message, "bad"); } }),
    no: (b) => { const dr = drawer("Send back", `<p class="muted">Tell them what to fix. They'll get an email.</p><div class="fld"><label for="nn">Your note</label><textarea class="in" id="nn" rows="4" maxlength="300"></textarea></div><button class="b b-p wide" data-act="go">Send back</button>`);
      bind(dr.el, { click: { go: (x) => busy(x, "Sending...", async () => { try { await api("team.verify", { quarter: d.quarter, email: b.dataset.e, decision: "reject", note: dr.el.querySelector("#nn").value }); dr.close(); toast("Sent back."); team({ el }); } catch (e) { toast(e.message, "bad"); } }) } }); } } });
}
