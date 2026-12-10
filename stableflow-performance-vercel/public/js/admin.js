import { api, esc, icon, avatar, badge, bind, busy, toast, pageHead, empty, tabs, fmtDateTime, go, session } from "./ui.js";

const kpi = (c, ic, label, value, sub) => `<div class="c kpi"><div class="chip-i c-${c}">${icon(ic, 19)}</div><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div></div>`;
const LABEL = { employee: "Employee", hr: "HR", admin: "Admin" };
const ACTION = { "access-set": ["Access changed", "violet"], "person-activate": ["Activated", "mint"], "person-deactivate": ["Deactivated", "coral"] };
const actionBadge = (a) => (ACTION[a] ? badge(ACTION[a][0], ACTION[a][1]) : badge(a, "gray"));

export async function admin({ el }) {
  let tab = "overview", ov = null, people = null, log = null, term = "", logTerm = "";
  const me = session.me;

  const overview = () => {
    const c = ov.counts;
    return `<div class="g4">
      ${kpi("indigo", "users", "Active people", c.active, `${c.inactive} inactive`)}
      ${kpi("coral", "shield", "Admins", c.admin, c.admin < 2 ? "Add a second admin" : "Full access")}
      ${kpi("violet", "briefcase", "HR", c.hr, "People and culture access")}
      ${kpi("mint", "user", "Employees", c.employee, "Own space and directory")}</div>
    <div class="split2"><section class="c pad"><div class="c-h"><h3>Things to check</h3><small>${ov.issues.length ? ov.issues.length + " open" : "All clear"}</small></div>
      ${ov.issues.length ? ov.issues.map((i) => `<div class="issue"><div class="chip-i c-${i.tone}">${icon("alert", 17)}</div><div><b>${esc(i.title)}</b><p>${esc(i.detail)}</p>${i.names.length ? `<div class="nm">${i.names.map((n) => badge(n, "gray")).join("")}</div>` : ""}</div></div>`).join("")
        : `<div class="empty sm"><div class="e-ic" style="color:var(--mint)">${icon("check", 22)}</div><b>Roster looks healthy</b><p>Every active person has a lead and a department.</p></div>`}</section>
      <section class="c pad"><div class="c-h"><h3>Recent activity</h3><button class="lnk" data-act="tab" data-k="audit">See all</button></div>
        ${ov.recent.length ? ov.recent.map(activity).join("") : `<p class="muted">Nothing logged yet.</p>`}</section></div>`;
  };
  const activity = (a) => `<div class="act-i"><span class="dot"></span><div class="grow"><b>${esc(a.actor)}</b> ${actionBadge(a.action)}<small>${esc(a.detail)}</small><small>${esc(fmtDateTime(a.time))}</small></div></div>`;

  const capability = () => `<section class="c pad"><div class="c-h"><h3>What each level can do</h3></div><div class="cap">
    <div><h4>${badge("Employee", "gray")}</h4><ul><li>Own reviews, appraisals and goals</li><li>Own profile and the directory</li><li>Team view if they lead people</li><li class="no">No HR or company data</li></ul></div>
    <div><h4>${badge("HR", "violet")}</h4><ul><li>Everything an employee has</li><li>HR dashboard, cycles, calibration, challenges</li><li>Company dashboard and people records</li><li class="no">Cannot change access levels</li></ul></div>
    <div><h4>${badge("Admin", "coral")}</h4><ul><li>Everything HR has</li><li>Change anyone's access level</li><li>Activate and deactivate people</li><li>Admin console and audit log</li></ul></div></div></section>`;

  const accessRows = () => {
    const t = term.toLowerCase();
    return people.filter((p) => !t || (p.name + p.email + p.dept + p.role).toLowerCase().includes(t)).map((p) => {
      const self = p.email === me.email;
      return `<tr class="${p.active ? "" : "off"}"><td><div class="who">${avatar(p.name, 38)}<div><b>${esc(p.name)}${self ? ` <small style="display:inline">(you)</small>` : ""}</b><small>${esc(p.role || p.email)}</small></div></div></td>
        <td>${esc(p.dept || "-")}</td>
        <td><select class="in acc-sel" data-in="acc" data-e="${esc(p.email)}" data-was="${p.access}" ${self ? "disabled" : ""} aria-label="Access for ${esc(p.name)}">${["employee", "hr", "admin"].map((a) => `<option value="${a}" ${a === p.access ? "selected" : ""}>${LABEL[a]}</option>`).join("")}</select></td>
        <td><button class="tgl ${p.active ? "on" : ""}" data-act="status" data-e="${esc(p.email)}" data-n="${esc(p.name)}" data-on="${p.active ? 1 : 0}" ${self ? "disabled" : ""}>${p.active ? "Active" : "Inactive"}</button></td></tr>`;
    }).join("") || `<tr><td colspan="4">${empty("No one matches")}</td></tr>`;
  };
  const access = () => `${capability()}<section class="c pad"><div class="c-h"><h3>Access and status</h3><small>Changes apply on the person's next click</small></div>
    <div class="searchbar"><input class="in" id="aq" data-in="aq" placeholder="Search people" value="${esc(term)}" aria-label="Search people"></div>
    <div class="tw"><table class="t"><thead><tr><th>Person</th><th>Department</th><th>Access</th><th>Status</th></tr></thead><tbody id="arows">${accessRows()}</tbody></table></div></section>`;

  const logRows = () => {
    const t = logTerm.toLowerCase();
    const l = log.filter((a) => !t || (a.actor + a.action + a.detail).toLowerCase().includes(t));
    return l.length ? l.map((a) => `<tr><td style="white-space:nowrap">${esc(fmtDateTime(a.time))}</td><td>${esc(a.actor)}</td><td>${actionBadge(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join("") : `<tr><td colspan="4">${empty("Nothing matches")}</td></tr>`;
  };
  const audit = () => `<section class="c pad"><div class="c-h"><h3>Audit log</h3><small>Latest ${log.length} entries</small></div>
    <div class="searchbar"><input class="in" id="lq" data-in="lq" placeholder="Search by person, action or detail" value="${esc(logTerm)}" aria-label="Search the audit log"></div>
    <div class="tw"><table class="t"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead><tbody id="lrows">${logRows()}</tbody></table></div></section>`;

  async function ensure() {
    if (tab === "overview" && !ov) ov = await api("admin.overview", {});
    if (tab === "access" && !people) people = (await api("hr.people", {})).people;
    if (tab === "audit" && !log) log = (await api("admin.audit", { limit: 200 })).items;
  }
  async function paint() {
    try { await ensure(); } catch (e) { toast(e.message, "bad"); }
    const body = tab === "overview" ? (ov ? overview() : "") : tab === "access" ? (people ? access() : "") : (log ? audit() : "");
    el.innerHTML = `${pageHead("Administration", "Admin console", "Who can do what, how healthy the roster is, and a record of changes.")}${tabs([["overview", "Overview"], ["access", "Access"], ["audit", "Audit log"]], tab)}${body}`;
  }
  await paint();

  bind(el, {
    click: {
      tab: (b) => { tab = b.dataset.k; paint(); },
      status: (b) => {
        const on = b.dataset.on === "1";
        if (!confirm(on ? `Deactivate ${b.dataset.n}? They are signed out and cannot sign in until you reactivate them.` : `Reactivate ${b.dataset.n}?`)) return;
        return busy(b, "...", async () => {
          try { await api("admin.status.set", { email: b.dataset.e, active: !on }); const p = people.find((x) => x.email === b.dataset.e); p.active = !on; ov = null; log = null; paint(); toast(on ? "Deactivated." : "Reactivated."); }
          catch (e) { toast(e.message, "bad"); }
        });
      }
    },
    change: {
      acc: async (s) => {
        const to = s.value, was = s.dataset.was;
        const p = people.find((x) => x.email === s.dataset.e);
        if (!confirm(`Change ${p.name} from ${LABEL[was]} to ${LABEL[to]}?${to === "admin" ? " Admins can change anyone's access." : ""}`)) { s.value = was; return; }
        s.disabled = true;
        try { await api("admin.access.set", { email: p.email, access: to }); p.access = to; s.dataset.was = to; ov = null; log = null; toast(`${p.name} is now ${LABEL[to]}.`); }
        catch (e) { s.value = was; toast(e.message, "bad"); }
        s.disabled = false;
      }
    },
    input: {
      aq: (i) => { term = i.value.trim(); const r = el.querySelector("#arows"); if (r) r.innerHTML = accessRows(); },
      lq: (i) => { logTerm = i.value.trim(); const r = el.querySelector("#lrows"); if (r) r.innerHTML = logRows(); }
    }
  });
}
