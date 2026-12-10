import { api, esc, icon, avatar, bigAvatar, banner, badge, bar, ring, lineChart, toast, bind, busy, fmtDate, f2, scoreColor, ratingTone, pageHead, empty, tabs, go, chooseImage, session, setThumb, hueFor } from "./ui.js";
import { openPerson } from "./hr.js";

const kpi = (c, ic, label, value, sub) => `<div class="c kpi"><div class="chip-i c-${c}">${icon(ic, 19)}</div><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div></div>`;
const tile = (ic, label, val) => `<div class="tile">${icon(ic, 18)}<div style="min-width:0"><small>${esc(label)}</small><b class="${val ? "" : "na"}" title="${esc(val || "")}">${val ? esc(val) : "Not added"}</b></div></div>`;
const info = (label, val, html) => `<div class="info"><small>${esc(label)}</small><b class="${val || html ? "" : "na"}">${html || (val ? esc(val) : "Not added")}</b></div>`;
const ACCESS = { admin: ["Admin", "coral"], hr: ["HR", "violet"], employee: ["Employee", "gray"] };
const profHref = (email) => `#/profile/${encodeURIComponent(email)}`;

/* ---------------- one person's profile ---------------- */
export async function profile({ el, arg }) {
  const wantsEdit = arg === "edit";
  const email = arg && !wantsEdit ? decodeURIComponent(arg) : session.me.email;
  let d = await api("profile.get", { email });
  let tab = wantsEdit && d.isSelf ? "edit" : "overview", draft = null;
  const first = d.person.name.split(" ")[0];

  const header = () => {
    const p = d.person, pr = d.profile, acc = ACCESS[p.access];
    const bannerBtns = d.isSelf ? `<div class="banner-edit"><button class="gl" data-act="banner">${icon("camera", 15)} ${pr.bannerVer ? "Change banner" : "Add banner"}</button>${pr.bannerVer ? `<button class="gl" data-act="banner-rm" aria-label="Remove banner">${icon("trash", 15)}</button>` : ""}</div>` : "";
    const actions = d.isSelf ? `<button class="b b-p b-s" data-act="to-edit">${icon("edit", 15)} Edit profile</button>`
      : `${d.staff ? `<button class="b b-g b-s" data-act="hr">Open in People</button>` : ""}<a class="b b-g b-s" href="mailto:${esc(p.email)}">${icon("mail", 15)} Email</a>`;
    return `<section class="c prof">${banner(p.name, p.email, pr.bannerVer, bannerBtns)}
      <div class="prof-b"><div class="pav">${bigAvatar(p.name, p.email, pr.avatarVer, 116)}${d.isSelf ? `<button class="pav-edit" data-act="photo" aria-label="Change photo">${icon("camera", 16)}</button>` : ""}</div>
        <div class="prof-n"><h2>${esc(p.name)}</h2><small>${esc(p.role || "Team member")}${p.dept ? " · " + esc(p.dept) : ""}</small>
          <div class="chips" style="margin-top:10px">${p.tier ? badge(p.tier, "mint") : ""}${acc && p.access !== "employee" ? badge(acc[0], acc[1]) : ""}${p.active ? badge("Active", "mint") : badge("Inactive", "gray")}</div></div>
        <div class="prof-a">${actions}</div></div>
      <div class="tiles">${tile("building", "Department", p.dept)}${tile("briefcase", "Tier", p.tier)}${tile("mail", "Email", p.email)}${tile("phone", "Phone", pr.phone)}</div></section>`;
  };

  const tabList = () => [["overview", "Overview"], ["personal", "Personal info"], ["work", "Work info"], ...(d.perf ? [["perf", "Performance"]] : []), ...(d.isSelf ? [["edit", "Edit profile"]] : [])];

  const personRow = (x, sub) => `<div class="row rlink" data-act="goto" data-e="${esc(x.email)}">${avatar(x.name, 42)}<div class="grow"><b>${esc(x.name)}</b><small>${esc(sub || x.role || "")}</small></div>${icon("chevR", 16)}</div>`;

  const overview = () => {
    const pf = d.perf, g = pf && pf.goals, lt = pf && pf.latest, rv = pf && pf.reviews;
    const gp = g && g.assigned ? Math.round((g.completed / g.assigned) * 100) : 0;
    const stats = pf ? `<div class="g4">
      ${kpi("indigo", "star", "Latest score", lt ? `${f2(lt.final)}<small> / 5</small>` : "-", lt ? esc(lt.rating) : "Shows after results publish")}
      ${kpi("mint", "target", "Goals completion", g && g.assigned ? gp + "%" : "-", g && g.assigned ? `${g.completed} of ${g.assigned} completed this quarter` : "Not entered yet")}
      ${kpi("amber", "check", "Reviews done", rv ? `${rv.done}<small> / ${rv.total}</small>` : "-", rv ? `${esc(rv.quarter)} cycle` : "No open cycle")}
      ${kpi("coral", "award", "Standing", lt && lt.band ? esc(lt.band) : "-", lt ? esc(lt.quarter) : "Company-wide")}</div>` : "";
    const nudge = d.isSelf && d.completeness && d.completeness.pct < 100 ? `<section class="c pad nudge">${ring({ pct: d.completeness.pct, size: 64, stroke: 9, color: "var(--coral)", value: d.completeness.pct + "%" })}<div class="grow"><b>Your profile is ${d.completeness.pct}% complete</b><small>A photo, a banner and a short bio help your team know who you are.</small></div><button class="b b-p b-s" data-act="to-edit">Finish it</button></section>` : "";
    const bio = d.profile.bio;
    const about = `<section class="c pad"><div class="c-h"><h3>About</h3>${d.isSelf ? `<button class="lnk" data-act="to-edit">${icon("edit", 14)} Edit</button>` : ""}</div>
      ${bio ? `<p class="about">${esc(bio)}</p>` : `<p class="muted">${d.isSelf ? "Tell your team a little about yourself." : esc(first) + " has not written a bio yet."}</p>`}
      ${d.profile.location ? `<div class="chips" style="margin-top:16px"><span class="bd t-gray">${icon("pin", 12)} ${esc(d.profile.location)}</span></div>` : ""}</section>`;
    const team = `<section class="c pad"><div class="c-h"><h3>Team</h3></div>
      ${d.leadInfo ? `<small class="eyebrow">Reports to</small>${personRow(d.leadInfo)}` : ""}
      ${d.reports.length ? `<small class="eyebrow" style="margin-top:12px">Direct reports (${d.reports.length})</small>${d.reports.slice(0, 5).map((x) => personRow(x)).join("")}${d.reports.length > 5 ? `<small style="margin-top:8px">and ${d.reports.length - 5} more</small>` : ""}` : ""}
      ${!d.leadInfo && !d.reports.length ? `<p class="muted">No reporting lines set yet.</p>` : ""}</section>`;
    return `${stats}${nudge}<div class="g2">${about}${team}</div>`;
  };

  const personal = () => `<section class="c pad"><div class="c-h"><h3>Personal info</h3>${d.isSelf ? `<button class="lnk" data-act="to-edit">${icon("edit", 14)} Edit</button>` : ""}</div>
    <div class="info-list">${info("Full name", d.person.name)}${info("Work email", d.person.email)}${info("Phone", d.profile.phone)}${info("Location", d.profile.location)}${info("Member since", d.person.joined ? fmtDate(d.person.joined) : "")}${info("Status", "", d.person.active ? badge("Active", "mint") : badge("Inactive", "gray"))}</div></section>`;

  const work = () => {
    const p = d.person;
    const lead = d.leadInfo ? `<a class="lnk" href="${profHref(d.leadInfo.email)}">${esc(d.leadInfo.name)}</a>` : "";
    return `<section class="c pad"><div class="c-h"><h3>Work info</h3></div>
    <div class="info-list">${info("Job title", p.role)}${info("Department", p.dept)}${info("Tier", p.tier)}${info("Direct lead", p.lead, lead)}${info("Direct reports", String(d.reports.length))}
    ${p.access ? info("Access level", "", badge(ACCESS[p.access][0], ACCESS[p.access][1])) : ""}</div></section>`;
  };

  const perf = () => {
    const pf = d.perf, g = pf.goals, lt = pf.latest;
    const gp = g && g.assigned ? Math.round((g.completed / g.assigned) * 100) : 0;
    const gl = g && g.assigned
      ? `<div class="okr" style="--c:var(--mint)"><div class="okr-h"><b>Completed</b><span>${gp}%</span></div><small>${g.completed} of ${g.assigned} goals</small>${bar(gp, "var(--mint)")}</div>
         <div class="okr" style="--c:var(--amber)"><div class="okr-h"><b>In progress</b><span>${Math.round((g.inProgress / g.assigned) * 100)}%</span></div><small>${g.inProgress} of ${g.assigned} goals</small>${bar((g.inProgress / g.assigned) * 100, "var(--amber)")}</div>
         <div class="okr" style="--c:var(--indigo)"><div class="okr-h"><b>Status</b>${badge(g.status === "None" ? "Not started" : g.status, g.status === "Verified" ? "mint" : g.status === "Submitted" ? "amber" : "gray")}</div><small>${esc(g.quarter)}</small></div>`
      : `<p class="muted">No goal numbers entered for ${g ? esc(g.quarter) : "this quarter"} yet.</p>`;
    const link = d.isSelf ? `<a class="b b-g b-s" href="#/appraisals">Open my appraisals</a>` : `<button class="b b-g b-s" data-act="scores">Open scores and feedback</button>`;
    return `<div class="split"><section class="c pad"><div class="c-h"><h3>Performance trend</h3><small>Final score per quarter</small></div>${lineChart(pf.trend.map((t) => ({ label: t.quarter, value: t.final })))}</section>
      <section class="c pad"><div class="c-h"><h3>Goals this quarter</h3></div>${gl}</section></div>
      <section class="c pad ring-row">${lt ? ring({ pct: (lt.final / 5) * 100, size: 110, stroke: 10, color: scoreColor(lt.final), value: f2(lt.final), sub: "of 5" }) : ""}
        <div class="grow"><small class="eyebrow">${lt ? esc(lt.quarter) + " result" : "No published result yet"}</small>
        ${lt ? `<div style="margin:6px 0">${badge(lt.rating, ratingTone(lt.rating))} ${lt.band ? badge(lt.band, "indigo") : ""}</div>` : `<p class="muted">Results appear here after People &amp; Culture publishes a cycle.</p>`}</div>${link}</section>`;
  };

  const edit = () => {
    const pr = d.profile, v = draft || pr, comp = d.completeness || { pct: 0, items: [] };
    return `<div class="edit-grid"><div>
      <section class="c pad"><div class="c-h"><h3>Photo and banner</h3></div>
        <div class="pic-row">${bigAvatar(d.person.name, d.person.email, pr.avatarVer, 96)}<div><div class="btnrow" style="margin:0"><button class="b b-g" data-act="photo">${icon("upload", 16)} Upload new photo</button>${pr.avatarVer ? `<button class="b b-g" data-act="photo-rm" aria-label="Remove photo">${icon("trash", 16)}</button>` : ""}</div><small>Square pictures work best. You can move and zoom before saving.</small></div></div>
        <div class="ban-prev">${banner(d.person.name, d.person.email, pr.bannerVer)}</div>
        <div class="btnrow"><button class="b b-g" data-act="banner">${icon("upload", 16)} ${pr.bannerVer ? "Change banner" : "Upload banner"}</button>${pr.bannerVer ? `<button class="b b-g" data-act="banner-rm" aria-label="Remove banner">${icon("trash", 16)}</button>` : ""}</div></section>
      <section class="c pad"><div class="c-h"><h3>Personal info</h3></div>
        <div class="form-grid"><div class="fld"><label for="ef-phone">Phone</label><input class="in" id="ef-phone" inputmode="tel" maxlength="30" value="${esc(v.phone)}" placeholder="+234 801 234 5678"></div>
        <div class="fld"><label for="ef-location">Location</label><input class="in" id="ef-location" maxlength="80" value="${esc(v.location)}" placeholder="Lagos, Nigeria"></div></div>
        <div class="fld"><label for="ef-bio">Bio</label><textarea class="in" id="ef-bio" rows="5" maxlength="600" data-in="bio" placeholder="What you work on, what you care about, how people can work with you.">${esc(v.bio)}</textarea></div>
        <div class="count" id="bio-n">${String(v.bio || "").length} / 600</div>
        <small class="muted">Your name, title and department come from People &amp; Culture. Ask them if those need to change.</small>
        <div class="btnrow"><button class="b b-p" data-act="save">Save changes</button></div></section></div>
      <aside class="c pad side-c"><h3 style="align-self:flex-start;margin-bottom:14px">Complete your profile</h3>
        ${ring({ pct: comp.pct, size: 150, stroke: 13, color: "var(--mint)", value: comp.pct + "%", sub: "complete" })}
        <ul class="checks">${comp.items.map((i) => `<li class="${i.done ? "ok" : ""}"><span class="ck">${icon("check", 12)}</span><span>${esc(i.label)}</span><em>${i.done ? "Done" : "+" + i.pts + "%"}</em></li>`).join("")}</ul></aside></div>`;
  };

  const body = () => (tab === "overview" ? overview() : tab === "personal" ? personal() : tab === "work" ? work() : tab === "perf" && d.perf ? perf() : edit());

  const keep = () => { const g = (i) => el.querySelector("#" + i); if (tab === "edit" && g("ef-bio")) draft = { phone: g("ef-phone").value, location: g("ef-location").value, bio: g("ef-bio").value }; };
  const paint = () => {
    keep();
    const crumb = d.isSelf ? `<div class="crumb">My profile</div>` : `<div class="crumb"><a href="#/directory">Directory</a> / ${esc(d.person.name)}</div>`;
    el.innerHTML = `${crumb}${header()}${tabs(tabList(), tab)}<div id="pbody">${body()}</div>`;
  };
  paint();
  const announce = () => window.dispatchEvent(new Event("sf:avatar"));
  const wrap = (b, label, fn) => busy(b, label, async () => { try { await fn(); } catch (e) { toast(e.message, "bad"); } });
  const upload = (kind) => async (b) => {
    const r = await chooseImage(kind);
    if (!r) return;
    await wrap(b, "Saving...", async () => {
      const res = await api("profile.photo", { kind, data: r.data, thumb: r.thumb });
      if (kind === "avatar") { d.profile.avatarVer = res.ver; setThumb(d.person.name, r.thumb); announce(); } else d.profile.bannerVer = res.ver;
      d.completeness = (await api("profile.get", { email: d.person.email })).completeness;
      paint(); toast(kind === "avatar" ? "Photo updated." : "Banner updated.");
    });
  };
  const remove = (kind) => (b) => {
    if (!confirm(kind === "avatar" ? "Remove your photo?" : "Remove your banner?")) return;
    return wrap(b, "...", async () => {
      await api("profile.photo.remove", { kind });
      if (kind === "avatar") { d.profile.avatarVer = 0; setThumb(d.person.name, null); announce(); } else d.profile.bannerVer = 0;
      d.completeness = (await api("profile.get", { email: d.person.email })).completeness;
      paint(); toast("Removed.");
    });
  };
  bind(el, {
    click: {
      tab: (b) => { tab = b.dataset.k; paint(); window.scrollTo({ top: 0 }); },
      "to-edit": () => { tab = "edit"; paint(); window.scrollTo({ top: 0, behavior: "smooth" }); },
      goto: (r) => go(profHref(r.dataset.e)),
      hr: () => openPerson(d.person.email, { tab: "profile", after: () => {} }),
      scores: () => openPerson(d.person.email, { tab: "scores" }),
      photo: upload("avatar"), banner: upload("banner"), "photo-rm": remove("avatar"), "banner-rm": remove("banner"),
      save: (b) => wrap(b, "Saving...", async () => {
        const v = (i) => el.querySelector("#" + i).value;
        const r = await api("profile.save", { phone: v("ef-phone"), location: v("ef-location"), bio: v("ef-bio") });
        d.profile.phone = v("ef-phone").trim(); d.profile.location = v("ef-location").trim(); d.profile.bio = v("ef-bio").trim();
        d.completeness = r.completeness; draft = null; paint(); toast("Profile saved.");
      })
    },
    input: { bio: (i) => { const n = el.querySelector("#bio-n"); if (n) n.textContent = `${i.value.length} / 600`; } }
  });
}

/* ---------------- directory (everyone) ---------------- */
export async function directory({ el }) {
  const d = await api("directory.list", {});
  let term = (session.dirQuery || "").toLowerCase(), dept = session.dirDept || "";
  session.dirQuery = ""; session.dirDept = "";
  const list = () => d.people.filter((p) => (!dept || p.dept === dept) && (!term || (p.name + " " + p.role + " " + p.dept + " " + p.location + " " + p.email).toLowerCase().includes(term)));
  const cards = () => {
    const l = list();
    return l.length ? `<div class="dgrid">${l.map((p) => `<a class="dcard" href="${profHref(p.email)}">${banner(p.name, p.email, 0)}<div class="dcard-b">${avatar(p.name, 62)}<h3>${esc(p.name)}</h3><small>${esc(p.role || "Team member")}</small>
      <div class="chips">${p.dept ? badge(p.dept, "indigo") : ""}${p.tier ? badge(p.tier, "gray") : ""}</div>${p.location ? `<div class="loc">${icon("pin", 13)} ${esc(p.location)}</div>` : ""}</div></a>`).join("")}</div>` : `<section class="c pad">${empty("No one matches", "Try a different name or clear the filters.")}</section>`;
  };
  const cnt = () => `${list().length} ${list().length === 1 ? "person" : "people"}`;
  el.innerHTML = `${pageHead("Company", "Directory", "Everyone at StableFlow. Open a profile to see their role, team and how to reach them.")}
    <div class="searchbar"><div class="srch" style="flex:1 1 320px;max-width:420px">${icon("search", 16)}<input id="dq" data-in="q" placeholder="Search name, role, department" value="${esc(term)}" aria-label="Search the directory"></div><small id="dn" style="margin-left:auto">${cnt()}</small></div>
    <div class="chipbar" style="margin-bottom:18px"><button class="cb ${dept ? "" : "on"}" data-act="dept" data-d="">All</button>${d.depts.map((x) => `<button class="cb ${dept === x ? "on" : ""}" data-act="dept" data-d="${esc(x)}">${esc(x)}</button>`).join("")}</div>
    <div id="dc">${cards()}</div>`;
  const repaint = () => { el.querySelector("#dc").innerHTML = cards(); el.querySelector("#dn").textContent = cnt(); el.querySelectorAll(".cb").forEach((b) => b.classList.toggle("on", b.dataset.d === dept)); };
  bind(el, { click: { dept: (b) => { dept = b.dataset.d; repaint(); } }, input: { q: (i) => { term = i.value.trim().toLowerCase(); repaint(); } } });
}
