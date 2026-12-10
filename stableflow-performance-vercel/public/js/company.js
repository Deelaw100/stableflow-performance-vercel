import { api, esc, icon, avatar, badge, bar, lineChart, bind, pageHead, empty, fmtDate, f2, scoreColor, ratingTone, go, session } from "./ui.js";

const kpi = (c, ic, label, value, sub) => `<div class="c kpi"><div class="chip-i c-${c}">${icon(ic, 19)}</div><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div></div>`;
const RC = { Exceptional: "var(--mint)", "Exceeds Expectations": "var(--indigo)", "Meets Expectations": "var(--amber)", "Partially Meets Expectations": "var(--coral)", "Below Expectations": "var(--red)" };

export async function company({ el }) {
  let q = null;
  async function load() {
    el.innerHTML = `<div class="skel"><i></i><i></i><i></i></div>`;
    const d = await api("company.overview", { quarter: q });
    q = d.cycle ? d.cycle.quarter : null;
    const c = d.cycle;
    const maxN = Math.max(1, ...d.distribution.map((x) => x.n));
    const maxT = Math.max(1, ...d.tiers.map((t) => t.n));
    const picker = d.cycles.length > 1 ? `<div class="seg">${d.cycles.slice(0, 6).map((x) => `<button class="${x === q ? "on" : ""}" data-act="q" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : "";

    const attention = [
      c ? [d.challenges, "msg", "coral", "Open challenges", "Waiting for a reply", "#/hr/challenges"] : null,
      c ? [d.goals.submitted, "target", "amber", "Goals to confirm", "Submitted by staff", "#/hr/cycles"] : null,
      c ? [d.lowData, "alert", "amber", "People with thin review data", "No manager review yet", "#/hr/calibration"] : null,
      [d.noLead, "users", "violet", "People with no direct lead", "They get no manager review", "#/hr/people"]
    ].filter(Boolean);

    el.innerHTML = `${pageHead("Company", "Company dashboard", c ? `Everything in one place for ${esc(c.quarter)}${c.deadline ? ", due " + esc(fmtDate(c.deadline)) : ""}.` : "Headcount and structure. Start a review cycle to see performance here.", picker)}
      <div class="g4">
        ${kpi("indigo", "users", "People", d.people, `${d.inactive} inactive, ${d.roles.admin} admin, ${d.roles.hr} HR`)}
        ${kpi("mint", "check", "Reviews submitted", c ? `${d.reviews.pct}<small>%</small>` : "-", c ? `${d.reviews.done} of ${d.reviews.total} reviews` : "No cycle yet")}
        ${kpi("amber", "star", "Company average", c && d.avg !== null ? `${f2(d.avg)}<small> / 5</small>` : "-", c ? `${d.scored} people scored` : "No cycle yet")}
        ${kpi("coral", "target", "Goals confirmed", c && d.goals.pct !== null ? `${d.goals.pct}<small>%</small>` : "-", c ? `${d.goals.verified} confirmed, ${d.goals.none} not entered` : "No cycle yet")}
      </div>
      <div class="split">
        <section class="c pad"><div class="c-h"><h3>Company average by quarter</h3><small>Published results</small></div>${d.trend.length ? lineChart(d.trend.map((t) => ({ label: t.quarter, value: t.final }))) : empty("No published results yet", "The trend appears after your first published cycle.")}</section>
        <section class="c pad"><div class="c-h"><h3>Score distribution</h3><small>${c ? esc(c.quarter) : ""}</small></div>
          ${c && d.scored ? `<div class="dist">${d.distribution.map((x) => `<div class="dist-r"><span>${esc(x.rating.replace(" Expectations", ""))}</span>${bar((x.n / maxN) * 100, RC[x.rating])}<b>${x.n}</b></div>`).join("")}</div>` : empty("No scores yet", "Scores appear as reviews come in.")}</section>
      </div>
      <section class="c pad"><div class="c-h"><h3>Departments</h3><small>Click a department to see its people</small></div>
        <div class="tw"><table class="t"><thead><tr><th>Department</th><th>People</th><th>Average score</th><th>Reviews done</th><th>Goals confirmed</th></tr></thead><tbody>
        ${d.depts.map((x) => `<tr class="click" data-act="dept" data-d="${esc(x.dept)}"><td><b>${esc(x.dept)}</b></td><td>${x.people}</td>
          <td>${x.avg !== null ? `<div class="mbar">${bar((x.avg / 5) * 100, scoreColor(x.avg))}<b>${f2(x.avg)}</b></div>` : `<span class="muted">-</span>`}</td>
          <td>${x.reviews !== null ? `<div class="mbar">${bar(x.reviews, "var(--indigo)")}<b>${x.reviews}%</b></div>` : `<span class="muted">-</span>`}</td>
          <td>${x.goals !== null ? `<div class="mbar">${bar(x.goals, "var(--mint)")}<b>${x.goals}%</b></div>` : `<span class="muted">-</span>`}</td></tr>`).join("")}
        </tbody></table></div></section>
      <div class="g3" style="align-items:start">
        <section class="c pad"><div class="c-h"><h3>Who needs attention</h3></div>
          ${attention.map(([n, ic, tone, t, s, href]) => `<div class="row rlink" data-act="href" data-h="${href}"><div class="chip-i c-${tone}" style="margin:0;width:38px;height:38px">${icon(ic, 17)}</div><div class="grow"><b>${esc(t)}</b><small>${esc(s)}</small></div>${n ? badge(String(n), tone) : badge("0", "gray")}</div>`).join("")}</section>
        <section class="c pad"><div class="c-h"><h3>Top scores</h3><small>${c ? esc(c.quarter) : ""}</small></div>
          ${d.top.length ? d.top.map((x, i) => `<div class="row rlink" data-act="person" data-e="${esc(x.email)}"><b style="width:18px;color:var(--muted)">${i + 1}</b>${avatar(x.name, 38)}<div class="grow"><b>${esc(x.name)}</b><small>${esc(x.dept || x.role || "")}</small></div><div style="text-align:right"><b>${f2(x.final)}</b><br>${badge(x.rating.replace(" Expectations", ""), ratingTone(x.rating))}</div></div>`).join("") : empty("Nothing yet", "Top scores show once reviews are in.")}</section>
        <section class="c pad"><div class="c-h"><h3>People by tier</h3></div>
          <div class="dist">${d.tiers.map((t) => `<div class="dist-r" style="grid-template-columns:130px 1fr 30px"><span>${esc(t.tier)}</span>${bar((t.n / maxT) * 100, "var(--violet)")}<b>${t.n}</b></div>`).join("")}</div></section>
      </div>`;
    bind(el, { click: {
      q: (b) => { q = b.dataset.q; load(); },
      dept: (r) => { session.dirDept = r.dataset.d === "Unassigned" ? "" : r.dataset.d; go("#/directory"); },
      href: (r) => go(r.dataset.h),
      person: (r) => go(`#/profile/${encodeURIComponent(r.dataset.e)}`)
    } });
  }
  await load();
}
