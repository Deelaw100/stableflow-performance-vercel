export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const go = (h) => { location.hash = h; };

export async function api(action, body) {
  const r = await fetch("/api/x/" + action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { location.reload(); throw new Error("Session ended"); }
  if (!r.ok) throw new Error(j.error || "Something went wrong.");
  return j;
}

const P = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  check: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  userCheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  msg: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  arrow: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  mail: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  trend: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  chevR: '<polyline points="9 18 15 12 9 6"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>'
};
export const icon = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

const COLORS = ["#4f5bff", "#12b886", "#f5a623", "#ff6b57", "#8b5cf6", "#2fa8f0", "#e0559c", "#5fa83a"];
export const colorFor = (n) => COLORS[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const initials = (n) => String(n).split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

// Small profile photos, keyed by lower-case name. Loaded once after sign-in.
let THUMBS = {};
export const setThumbs = (m) => { THUMBS = m || {}; };
export const setThumb = (name, url) => { if (url) THUMBS[String(name).toLowerCase()] = url; else delete THUMBS[String(name).toLowerCase()]; };
export const avatar = (n, s = 40) => {
  const t = THUMBS[String(n).toLowerCase()];
  return `<span class="av" style="--c:${colorFor(n)};--s:${s}px">${esc(initials(n))}${t ? `<img src="${t}" alt="">` : ""}</span>`;
};
export const photoUrl = (email, kind, ver) => `/api/photo?e=${encodeURIComponent(email)}&k=${kind}&v=${ver || 0}`;
// Large avatar: the full photo when there is one, initials underneath as the fallback.
export const bigAvatar = (name, email, ver, s = 116) =>
  `<span class="av" style="--c:${colorFor(name)};--s:${s}px">${esc(initials(name))}${ver ? `<img data-fb src="${photoUrl(email, "avatar", ver)}" alt="">` : ""}</span>`;
const HUES = [235, 8, 160, 38, 265, 200, 330, 100];
export const hueFor = (n) => HUES[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
export const banner = (name, email, ver, extra = "") =>
  `<div class="banner" style="--h:${hueFor(name)}"><i></i><i></i>${ver ? `<img data-fb src="${photoUrl(email, "banner", ver)}" alt="">` : ""}${extra}</div>`;
// A picture that fails to load is removed, which reveals the initials or gradient underneath.
document.addEventListener("error", (e) => { const t = e.target; if (t && t.tagName === "IMG" && t.hasAttribute("data-fb")) t.remove(); }, true);
export const session = { me: null };
export const fmtDateTime = (d) => { const t = Date.parse(d); return t ? new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) : ""; };

export const fmtDate = (d) => { const t = Date.parse(d); return t ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : ""; };
export const daysLeft = (d) => (d ? Math.ceil((Date.parse(d + "T23:59:59Z") - Date.now()) / 86400000) : null);
export const f2 = (n) => (n === null || n === undefined || n === "" ? "-" : Number(n).toFixed(2));
export const badge = (t, tone = "gray") => `<span class="bd t-${tone}">${esc(t)}</span>`;
export const bar = (pct, color = "var(--indigo)") => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${color}"></i></div>`;
export const empty = (msg, sub = "") => `<div class="empty"><div class="e-ic">${icon("star", 22)}</div><b>${esc(msg)}</b>${sub ? `<p>${esc(sub)}</p>` : ""}</div>`;

const REL = { Self: ["Self review", "amber"], Manager: ["Direct report", "indigo"], Peer: ["Peer", "violet"], Report: ["Upward review", "mint"] };
export const relBadge = (r) => badge((REL[r] || [r, "gray"])[0], (REL[r] || [r, "gray"])[1]);
export const ratingTone = (r = "") => (/Exceptional/.test(r) ? "mint" : /Exceeds/.test(r) ? "indigo" : /^Meets/.test(r) ? "amber" : /Partially/.test(r) ? "coral" : "red");
export const scoreColor = (v) => (v === null || v === undefined ? "var(--muted)" : v >= 4.5 ? "var(--mint)" : v >= 3.5 ? "var(--indigo)" : v >= 2.5 ? "var(--amber)" : "var(--coral)");

export const pageHead = (crumb, title, sub, actions) =>
  `<div class="ph"><div><div class="crumb">${crumb}</div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${actions ? `<div class="ph-a">${actions}</div>` : ""}</div>`;

export function ring({ pct = 0, size = 112, stroke = 10, color = "var(--indigo)", value, sub }) {
  const r = 50 - stroke / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return `<div class="ring" style="--s:${size}px"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" class="rg-bg" stroke-width="${stroke}"/><circle cx="50" cy="50" r="${r}" class="rg-fg" stroke-width="${stroke}" style="stroke:${color}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><div class="rg-t"><b>${value ?? Math.round(pct) + "%"}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;
}

export function lineChart(pts, { w = 560, h = 190, min = 1, max = 5, color = "#4f5bff" } = {}) {
  const ok = pts.filter((p) => p.value !== null && p.value !== undefined);
  if (!ok.length) return `<div class="empty sm"><b>No scores yet</b><p>Your trend appears after your first published cycle.</p></div>`;
  const L = 32, R = 16, T = 14, B = 30, iw = w - L - R, ih = h - T - B, n = pts.length;
  const X = (i) => L + (n === 1 ? iw / 2 : (iw * i) / (n - 1));
  const Y = (v) => T + ih - ((v - min) / (max - min)) * ih;
  const id = "g" + Math.random().toString(36).slice(2, 7);
  const grid = [1, 2, 3, 4, 5].map((v) => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" class="lc-g"/><text x="${L - 8}" y="${Y(v) + 4}" class="lc-t" text-anchor="end">${v}</text>`).join("");
  const xy = pts.map((p, i) => (p.value == null ? null : [X(i), Y(p.value), p])).filter(Boolean);
  const line = xy.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const area = xy.length > 1 ? `${line} L${xy[xy.length - 1][0].toFixed(1)} ${T + ih} L${xy[0][0].toFixed(1)} ${T + ih} Z` : "";
  const dots = xy.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="5" class="lc-d" style="stroke:${color}"/><text x="${p[0].toFixed(1)}" y="${(p[1] - 11).toFixed(1)}" class="lc-v" text-anchor="middle">${Number(p[2].value).toFixed(2)}</text>`).join("");
  const labels = pts.map((p, i) => `<text x="${X(i).toFixed(1)}" y="${h - 8}" class="lc-t" text-anchor="middle">${esc(p.label)}</text>`).join("");
  return `<svg class="lc" viewBox="0 0 ${w} ${h}" role="img" aria-label="Score trend"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${color};stop-opacity:.28"/><stop offset="1" style="stop-color:${color};stop-opacity:0"/></linearGradient></defs>${grid}${area ? `<path d="${area}" fill="url(#${id})"/>` : ""}<path d="${line}" class="lc-l" style="stroke:${color}"/>${dots}${labels}</svg>`;
}

export function toast(msg, tone = "ok") {
  let t = $("#toasts");
  if (!t) { t = document.createElement("div"); t.id = "toasts"; document.body.appendChild(t); }
  const d = document.createElement("div"); d.className = "toast " + tone; d.textContent = msg; t.appendChild(d);
  setTimeout(() => d.remove(), 4200);
}

export function drawer(title, html) {
  const wrap = document.createElement("div");
  wrap.className = "dr-wrap";
  wrap.innerHTML = `<div class="dr-scrim"></div><aside class="dr" role="dialog" aria-label="${esc(title)}"><header class="dr-h"><h3>${esc(title)}</h3><button class="ib" data-close aria-label="Close">${icon("x")}</button></header><div class="dr-b">${html}</div></aside>`;
  document.body.appendChild(wrap); document.body.classList.add("noscroll");
  const close = () => { wrap.remove(); document.body.classList.remove("noscroll"); };
  wrap.querySelector(".dr-scrim").onclick = close; wrap.querySelector("[data-close]").onclick = close;
  return { el: wrap.querySelector(".dr-b"), close };
}

export function bind(el, h = {}) {
  el.onclick = (e) => { const t = e.target.closest("[data-act]"); if (t && el.contains(t) && h.click && h.click[t.dataset.act]) h.click[t.dataset.act](t, e); };
  el.oninput = (e) => { const t = e.target.closest("[data-in]"); if (t && h.input && h.input[t.dataset.in]) h.input[t.dataset.in](t, e); };
  el.onchange = (e) => { const t = e.target.closest("[data-in]"); if (t && h.change && h.change[t.dataset.in]) h.change[t.dataset.in](t, e); };
}

export async function busy(btn, label, fn) {
  const o = btn.innerHTML; btn.disabled = true; if (label) btn.textContent = label;
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = o; }
}
export const tabs = (items, on) => `<div class="tabs" role="tablist">${items.map(([k, l]) => `<button class="tab ${k === on ? "on" : ""}" role="tab" data-act="tab" data-k="${k}">${esc(l)}</button>`).join("")}</div>`;

export function modal(html, { wide = false, onClose = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "md-wrap";
  wrap.innerHTML = `<div class="md-scrim"></div><div class="md ${wide ? "wide" : ""}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap); document.body.classList.add("noscroll");
  const close = () => { if (!wrap.isConnected) return; wrap.remove(); document.body.classList.remove("noscroll"); document.removeEventListener("keydown", onKey); if (onClose) onClose(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  wrap.querySelector(".md-scrim").onclick = close;
  return { el: wrap.querySelector(".md"), close };
}

/* ---- picture picker + cropper: drag to move, slider to zoom, saved as a small JPEG ---- */
const LIMIT = 44000; // a Google Sheets cell holds 50,000 characters
const CROP = { avatar: { vw: 300, vh: 300, outs: [240, 200, 160, 128, 96], ratio: 1 }, banner: { vw: 600, vh: 150, outs: [1000, 860, 720, 600, 480, 360], ratio: 4 } };

export function chooseImage(kind) {
  return new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif";
    inp.addEventListener("cancel", () => resolve(null));
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return resolve(null);
      if (!/^image\//.test(f.type)) { toast("Pick a picture file (JPG or PNG).", "bad"); return resolve(null); }
      if (f.size > 15 * 1024 * 1024) { toast("That picture is over 15 MB. Pick a smaller one.", "bad"); return resolve(null); }
      const fr = new FileReader();
      fr.onerror = () => { toast("Couldn't read that picture.", "bad"); resolve(null); };
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => { toast("Couldn't open that picture. Try a JPG or PNG.", "bad"); resolve(null); };
        img.onload = () => openCrop(img, kind, resolve);
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    };
    inp.click();
  });
}

function openCrop(img, kind, resolve) {
  const C = CROP[kind], vw = C.vw, vh = C.vh, iw = img.naturalWidth, ih = img.naturalHeight;
  const m = modal(`<h3 class="md-t">${kind === "avatar" ? "Adjust your photo" : "Adjust your banner"}</h3>
    <p class="muted md-s">Drag the picture to move it. Use the slider to zoom.</p>
    <div class="crop ${kind}"><canvas width="${vw}" height="${vh}"></canvas></div>
    <label class="zoom"><span>${icon("search", 14)}</span><input type="range" min="1" max="3" step="0.01" value="1" aria-label="Zoom"></label>
    <div class="md-a"><button class="b b-g" data-x="no">Cancel</button><button class="b b-p" data-x="ok">Use this picture</button></div>`, { wide: kind === "banner", onClose: () => finish(null) });
  const cv = m.el.querySelector("canvas"), ctx = cv.getContext("2d"), rg = m.el.querySelector("input");
  const base = Math.max(vw / iw, vh / ih);
  let zoom = 1, ox = 0, oy = 0;
  const scale = () => base * zoom;
  const clamp = () => { const dw = iw * scale(), dh = ih * scale(); ox = Math.min(0, Math.max(vw - dw, ox)); oy = Math.min(0, Math.max(vh - dh, oy)); };
  ox = (vw - iw * scale()) / 2; oy = (vh - ih * scale()) / 2;
  const draw = () => {
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(img, ox, oy, iw * scale(), ih * scale());
    if (kind === "avatar") { // dim the corners so people see the round result
      ctx.save(); ctx.fillStyle = "rgba(10,12,30,.45)"; ctx.beginPath(); ctx.rect(0, 0, vw, vh); ctx.arc(vw / 2, vh / 2, vw / 2 - 2, 0, Math.PI * 2, true); ctx.fill("evenodd"); ctx.restore();
    }
  };
  draw();
  let drag = null;
  cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, ox, oy }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => {
    if (!drag) return;
    const k = vw / cv.getBoundingClientRect().width;
    ox = drag.ox + (e.clientX - drag.x) * k; oy = drag.oy + (e.clientY - drag.y) * k; clamp(); draw();
  };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  rg.oninput = () => {
    const cx = (vw / 2 - ox) / scale(), cy = (vh / 2 - oy) / scale();
    zoom = Number(rg.value); ox = vw / 2 - cx * scale(); oy = vh / 2 - cy * scale(); clamp(); draw();
  };
  const render = (w, h, q) => {
    const o = document.createElement("canvas"); o.width = w; o.height = h;
    const c = o.getContext("2d"), k = w / vw;
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = "high";
    c.drawImage(img, ox * k, oy * k, iw * scale() * k, ih * scale() * k);
    return o.toDataURL("image/jpeg", q);
  };
  const exportFit = () => {
    for (const w of C.outs) for (const q of [0.86, 0.76, 0.66, 0.56, 0.46, 0.36]) {
      const d = render(w, Math.round(w / C.ratio), q); if (d.length <= LIMIT) return d;
    }
    return null;
  };
  let done = false;
  const finish = (v) => { if (done) return; done = true; m.close(); resolve(v); };
  m.el.querySelector('[data-x="no"]').onclick = () => finish(null);
  m.el.querySelector('[data-x="ok"]').onclick = () => {
    const data = exportFit();
    if (!data) { toast("That picture is too detailed to save. Try a simpler one.", "bad"); return; }
    let thumb = null;
    if (kind === "avatar") { for (const q of [0.8, 0.65, 0.5]) { thumb = render(96, 96, q); if (thumb.length <= 12000) break; } }
    finish({ data, thumb });
  };
}
