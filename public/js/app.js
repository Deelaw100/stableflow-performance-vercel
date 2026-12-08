import { api, esc, $, icon, avatar, bind, empty, go } from "./ui.js";
import * as E from "./employee.js";
import * as H from "./hr.js";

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
let ME = null, navId = 0, leave = null;
const NAV = [
  ["overview", "Overview", "home", "My space"], ["reviews", "My reviews", "check", "My space"], ["appraisals", "Appraisals", "chart", "My space"],
  ["goals", "Goals and tasks", "target", "My space"], ["team", "My team", "userCheck", "My space", "team"],
  ["hr", "HR overview", "grid", "People & Culture", "staff"], ["hr/cycles", "Cycles", "layers", "People & Culture", "staff"],
  ["hr/people", "People", "users", "People & Culture", "staff"], ["hr/calibration", "Calibration", "sliders", "People & Culture", "staff"],
  ["hr/challenges", "Challenges", "msg", "People & Culture", "staff"]
];
const VIEWS = { overview: E.overview, reviews: E.reviews, review: E.review, appraisals: E.appraisals, goals: E.goals, team: E.team,
  hr: H.overview, "hr/cycles": H.cycles, "hr/people": H.people, "hr/calibration": H.calibration, "hr/challenges": H.challenges };

function shell() {
  const staff = ME.access !== "employee";
  const items = NAV.filter((n) => !n[4] || (n[4] === "staff" && staff) || (n[4] === "team" && (ME.hasTeam || staff)));
  let sec = "";
  const links = items.map((n) => { const h = n[3] !== sec ? `<div class="nav-h">${n[3]}</div>` : ""; sec = n[3];
    return `${h}<a class="nav-i" href="#/${n[0]}" data-k="${n[0]}">${icon(n[2], 18)}<span>${n[1]}</span></a>`; }).join("");
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  root.innerHTML = `<div class="app"><div class="nscrim"></div>
    <aside class="nav" id="nav"><div class="brand">STABLEFLOW<i> .</i></div>${links}</aside>
    <div class="main"><header class="top"><button class="ib burger" id="burger" aria-label="Menu">${icon("menu", 20)}</button><div class="grow"></div>
      <button class="pill" id="themeBtn">${dark ? "Light mode" : "Dark mode"}</button><button class="pill" id="out">Sign out</button>${avatar(ME.name, 38)}</header>
      <main id="view"></main></div></div>`;
  const nav = $("#nav"), scrim = $(".nscrim");
  $("#burger").onclick = () => { nav.classList.add("open"); scrim.classList.add("on"); };
  scrim.onclick = () => { nav.classList.remove("open"); scrim.classList.remove("on"); };
  $("#themeBtn").onclick = (e) => { const n = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"; setTheme(n); e.target.textContent = n === "dark" ? "Light mode" : "Dark mode"; };
  $("#out").onclick = async () => { try { if (leave) await leave(); await post("/api/logout"); } catch (e) {} ME = null; location.hash = ""; loginView(); };
}

async function render() {
  if (!ME || !$("#view")) return;
  const my = ++navId;
  if (leave) { const f = leave; leave = null; try { await f(); } catch (e) {} }
  const parts = (location.hash.replace(/^#\/?/, "") || "overview").split("/");
  let key = parts[0] === "hr" ? (parts[1] ? "hr/" + parts[1] : "hr") : parts[0];
  if (!VIEWS[key]) key = "overview";
  if (key.startsWith("hr") && ME.access === "employee") { location.hash = "#/overview"; return; }
  document.querySelectorAll(".nav-i").forEach((a) => a.classList.toggle("on", a.dataset.k === key || (key === "review" && a.dataset.k === "reviews")));
  $("#nav").classList.remove("open"); $(".nscrim").classList.remove("on");
  const el = document.createElement("div");
  el.innerHTML = `<div class="skel"><i></i><i></i><i></i></div>`;
  $("#view").replaceChildren(el);
  try {
    await VIEWS[key]({ me: ME, el, arg: parts[1], go, onLeave: (f) => { leave = f; } });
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
    ME = await r.json();
    shell();
    render();
  } catch (e) { loginView(); }
}
boot();
