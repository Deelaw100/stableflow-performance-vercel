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
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>'
};
export const icon = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

const COLORS = ["#4f5bff", "#12b886", "#f5a623", "#ff6b57", "#8b5cf6", "#2fa8f0", "#e0559c", "#5fa83a"];
export const colorFor = (n) => COLORS[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const initials = (n) => String(n).split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const avatar = (n, s = 40) => `<span class="av" style="--c:${colorFor(n)};--s:${s}px">${esc(initials(n))}</span>`;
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
