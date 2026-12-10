import { api, esc, $, icon, avatar, bind, empty, go, setThumbs, session } from "./ui.js";
import * as E from "./employee.js";
import * as H from "./hr.js";
import * as P from "./profile.js";
import * as C from "./company.js";
import * as A from "./admin.js";

const root = document.getElementById("root");

async function post(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong.");
  return j;
}
function setTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("sf-theme", t); } catch (e) {}
}

/* ---------------- login ---------------- */
function loginView() {
  root.innerHTML = `
  <div class="login">
    <section class="hero">
      <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>
      <div class="lbrand">STABLEFLOW<i> .</i></div>
      <div>
        <h1>Feedback that <em>goes somewhere.</em></h1>
        <p>Your reviews, your goals and your growth, in one place. Sign in with your work email. No password to remember.</p>
      </div>
      <div class="hchips"><span class="hchip">360 reviews</span><span class="hchip">Quarterly goals</span><span class="hchip">Anonymous by design</span></div>
    </section>
    <section class="side"><div class="card" id="card"></div></section>
  </div>`;
  emailStep();
}
function emailStep(msg) {
  const card = $("#card");
  card.innerHTML = `
    <h2>Sign in</h2>
    <p class="sub">Enter your work email and we'll send you a 6-digit code.</p>
    ${msg ? `<div class="err">${esc(msg)}</div>` : ""}
    <label for="em">Work email</label>
    <input class="input" id="em" type="email" autocomplete="email" placeholder="you@stableflowhq.com">
    <button class="btn" id="go">Send my code</button>
    <p class="note">If your email is on the team roster, the code arrives within a minute. Check spam if it doesn't.</p>`;
  const em = $("#em"), goBtn = $("#go");
  em.focus();
  const submit = async () => {
    const email = em.value.trim().toLowerCase();
    if (!email) return;
    goBtn.disabled = true; goBtn.textContent = "Sending...";
    try { await post("/api/auth-request", { email }); codeStep(email); }
    catch (e) { emailStep(e.message); }
  };
  goBtn.onclick = submit;
  em.onkeydown = (e) => { if (e.key === "Enter") submit(); };
}
function codeStep(email, msg) {
  const card = $("#card");
  card.innerHTML = `
    <h2>Check your inbox</h2>
    <p class="sub">If <strong>${esc(email)}</strong> is on the roster, a code is on its way.</p>
    ${msg ? `<div class="err">${esc(msg)}</div>` : ""}
    <label for="cd">6-digit code</label>
    <input class="input code" id="cd" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000">
    <button class="btn" id="go">Sign in</button>
    <button class="link" id="resend" disabled>Resend in 45s</button>
    <button class="link" id="back">Use a different email</button>`;
  const cd = $("#cd"), goBtn = $("#go"), rs = $("#resend");
  cd.focus();
  let left = 45;
  const t = setInterval(() => {
    left--;
    if (!document.body.contains(rs)) return clearInterval(t);
    if (left <= 0) { clearInterval(t); rs.disabled = false; rs.textContent = "Send a new code"; }
    else rs.textContent = `Resend in ${left}s`;
  }, 1000);
  const submit = async () => {
    if (cd.value.replace(/\D/g, "").length !== 6) return;
    goBtn.disabled = true; goBtn.textContent = "Checking...";
    try { await post("/api/auth-verify", { email, code: cd.value }); clearInterval(t); boot(); }
    catch (e) { clearInterval(t); codeStep(email, e.message); }
  };
  goBtn.onclick = submit;
  cd.oninput = () => { if (cd.value.replace(/\D/g, "").length === 6) submit(); };
  cd.onkeydown = (e) => { if (e.key === "Enter") submit(); };
  rs.onclick = async () => { clearInterval(t); try { await post("/api/auth-request", { email }); } catch (e) {} codeStep(email); };
  $("#back").onclick = () => { clearInterval(t); emailStep(); };
}

/* ---------------- shell + router ---------------- */
let ME = null, navId = 0, leave = null, PEOPLE = null;
// [route, label, icon, section, who can see it]
const NAV = [
  ["overview", "Overview", "home", "My space"], ["reviews", "My reviews", "check", "My space"], ["appraisals", "Appraisals", "chart", "My space"],
  ["goals", "Goals and tasks", "target", "My space"], ["team", "My team", "userCheck", "My space", "team"],
  ["directory", "Directory", "users", "Company"], ["company", "Company dashboard", "globe", "Company", "staff"],
  ["hr", "HR dashboard", "grid", "People & Culture", "staff"], ["hr/cycles", "Cycles", "layers", "People & Culture", "staff"],
  ["hr/people", "People", "briefcase", "People & Culture", "staff"], ["hr/calibration", "Calibration", "sliders", "People & Culture", "staff"],
  ["hr/challenges", "Challenges", "msg", "People & Culture", "staff"],
  ["admin", "Admin console", "shield", "Administration", "admin"]
];
const VIEWS = { overview: E.overview, reviews: E.reviews, review: E.review, appraisals: E.appraisals, goals: E.goals, team: E.team,
  profile: P.profile, directory: P.directory, company: C.company, admin: A.admin,
  hr: H.overview, "hr/cycles": H.cycles, "hr/people": H.people, "hr/calibration": H.calibration, "hr/challenges": H.challenges };
const TITLE = { overview: "Overview", reviews: "My reviews", review: "Review", appraisals: "Appraisals", goals: "Goals and tasks", team: "My team", profile: "Profile", directory: "Directory", company: "Company dashboard", admin: "Admin console", hr: "HR dashboard", "hr/cycles": "Cycles", "hr/people": "People", "hr/calibration": "Calibration", "hr/challenges": "Challenges" };
const ROLE = { admin: "Admin", hr: "HR" };
const isStaff = () => ME.access !== "employee";

const topAvatar = () => `<a href="#/profile" aria-label="My profile" style="display:inline-flex">${avatar(ME.name, 40)}</a>`;
const meCard = () => `<a class="me-card" id="mecard" href="#/profile">${avatar(ME.name, 40)}<div class="grow"><b>${esc(ME.name)}</b><small>${esc(ROLE[ME.access] || ME.tier || "Team member")}</small></div>${icon("chevR", 16)}</a>`;
function refreshAvatars() {
  const t = $("#topav"), m = $("#mecard");
  if (t) t.innerHTML = topAvatar();
  if (m) m.outerHTML = meCard();
}
window.addEventListener("sf:avatar", refreshAvatars);

function themeLabel() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  return `${icon(dark ? "sun" : "moon", 16)}<span class="lbl">${dark ? "Light mode" : "Dark mode"}</span>`;
}

function shell() {
  const items = NAV.filter((n) => !n[4] || (n[4] === "staff" && isStaff()) || (n[4] === "admin" && ME.access === "admin") || (n[4] === "team" && (ME.hasTeam || isStaff())));
  let sec = "";
  const links = items.map((n) => { const h = n[3] !== sec ? `<div class="nav-h">${n[3]}</div>` : ""; sec = n[3];
    return `${h}<a class="nav-i" href="#/${n[0]}" data-k="${n[0]}">${icon(n[2], 18)}<span>${n[1]}</span></a>`; }).join("");
  root.innerHTML = `<div class="app"><div class="nscrim"></div>
    <aside class="nav" id="nav"><div class="brand">STABLEFLOW<i> .</i></div>${links}<div class="nav-sp"></div>${meCard()}</aside>
    <div class="main"><header class="top"><button class="ib burger" id="burger" aria-label="Menu">${icon("menu", 20)}</button>
      <div class="srch">${icon("search", 16)}<input id="q" type="search" autocomplete="off" placeholder="Search people" aria-label="Search people"><div class="sr-list hidden" id="srl"></div></div>
      <div class="grow"></div>
      <button class="pill" id="themeBtn" aria-label="Switch theme">${themeLabel()}</button>
      <button class="pill" id="out" aria-label="Sign out">${icon("logout", 16)}<span class="lbl">Sign out</span></button><span id="topav">${topAvatar()}</span></header>
      <main id="view"></main></div></div>`;
  const nav = $("#nav"), scrim = $(".nscrim");
  $("#burger").onclick = () => { nav.classList.add("open"); scrim.classList.add("on"); };
  scrim.onclick = () => { nav.classList.remove("open"); scrim.classList.remove("on"); };
  $("#themeBtn").onclick = (e) => { const n = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"; setTheme(n); e.currentTarget.innerHTML = themeLabel(); };
  $("#out").onclick = async () => { try { if (leave) await leave(); await post("/api/logout"); } catch (e) {} ME = null; session.me = null; PEOPLE = null; location.hash = ""; loginView(); };
  wireSearch();
}

/* quick people search in the top bar */
function wireSearch() {
  const q = $("#q"), list = $("#srl");
  let hits = [], at = -1;
  const close = () => { list.classList.add("hidden"); at = -1; };
  const paint = () => {
    list.innerHTML = hits.length
      ? hits.map((p, i) => `<a class="sr-i ${i === at ? "on" : ""}" href="#/profile/${encodeURIComponent(p.email)}">${avatar(p.name, 36)}<div><b>${esc(p.name)}</b><small>${esc(p.role || "Team member")}${p.dept ? " · " + esc(p.dept) : ""}</small></div></a>`).join("") +
        `<a class="sr-i" href="#/directory" data-all="1"><div><b>See everyone in the directory</b></div></a>`
      : `<div class="sr-none">No one found</div>`;
    list.classList.remove("hidden");
  };
  const run = async () => {
    const t = q.value.trim().toLowerCase();
    if (!t) return close();
    try { if (!PEOPLE) PEOPLE = (await api("directory.list", {})).people; } catch (e) { return; }
    hits = PEOPLE.filter((p) => (p.name + " " + p.role + " " + p.dept).toLowerCase().includes(t)).slice(0, 6);
    at = -1; paint();
  };
  q.oninput = run;
  q.onfocus = () => { if (q.value.trim()) run(); };
  q.onkeydown = (e) => {
    if (e.key === "Escape") { q.value = ""; close(); q.blur(); }
    else if (e.key === "ArrowDown" && hits.length) { e.preventDefault(); at = (at + 1) % hits.length; paint(); }
    else if (e.key === "ArrowUp" && hits.length) { e.preventDefault(); at = (at - 1 + hits.length) % hits.length; paint(); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (hits[at]) { go(`#/profile/${encodeURIComponent(hits[at].email)}`); }
      else { session.dirQuery = q.value.trim(); if (location.hash === "#/directory") render(); else go("#/directory"); }
      q.value = ""; close(); q.blur();
    }
  };
  list.onmousedown = (e) => { const a = e.target.closest("a"); if (a) { if (a.dataset.all) session.dirQuery = q.value.trim(); setTimeout(() => { q.value = ""; close(); }, 0); } };
  document.addEventListener("click", (e) => { if (!e.target.closest(".srch")) close(); });
}

async function render() {
  if (!ME || !$("#view")) return;
  const my = ++navId;
  if (leave) { const f = leave; leave = null; try { await f(); } catch (e) {} }
  const parts = (location.hash.replace(/^#\/?/, "") || "overview").split("/");
  let key = parts[0] === "hr" ? (parts[1] ? "hr/" + parts[1] : "hr") : parts[0];
  if (!VIEWS[key]) key = "overview";
  if ((key.startsWith("hr") || key === "company") && !isStaff()) { location.hash = "#/overview"; return; }
  if (key === "admin" && ME.access !== "admin") { location.hash = "#/overview"; return; }
  const arg = key === "profile" ? parts[1] : key.startsWith("hr") ? parts[1] : parts[1];
  const mine = key === "profile" && (!arg || arg === "edit" || decodeURIComponent(arg) === ME.email);
  document.querySelectorAll(".nav-i").forEach((a) => a.classList.toggle("on", a.dataset.k === key || (key === "review" && a.dataset.k === "reviews")));
  const mc = $("#mecard"); if (mc) mc.style.outline = mine ? "2px solid var(--indigo)" : "";
  document.title = `${TITLE[key] || "StableFlow"} | StableFlow`;
  $("#nav").classList.remove("open"); $(".nscrim").classList.remove("on");
  const el = document.createElement("div");
  el.innerHTML = `<div class="skel"><i></i><i></i><i></i></div>`;
  $("#view").replaceChildren(el);
  try {
    await VIEWS[key]({ me: ME, el, arg, go, onLeave: (f) => { leave = f; } });
    if (my === navId) window.scrollTo(0, 0);
  } catch (e) {
    if (my !== navId) return;
    el.innerHTML = `<section class="c pad">${empty("Couldn't load this page", e.message)}<div class="center"><button class="b b-p" data-act="retry">Try again</button></div></section>`;
    bind(el, { click: { retry: render } });
  }
}
window.addEventListener("hashchange", render);

async function boot() {
  try {
    const r = await fetch("/api/me");
    if (!r.ok) return loginView();
    ME = await r.json(); session.me = ME;
    // Profile photos are small, so load them before the first paint (but never wait long).
    try { const t = await Promise.race([api("directory.thumbs", {}), new Promise((_, rej) => setTimeout(rej, 2500))]); setThumbs(t.thumbs); } catch (e) {}
    shell();
    render();
  } catch (e) { loginView(); }
}
boot();
