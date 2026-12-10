import crypto from "node:crypto";

const b64u = (b) => Buffer.from(b).toString("base64url");
const enc = encodeURIComponent;
let tok = null;

function creds() {
  let raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "";
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set");
  if (raw.trim()[0] !== "{") raw = Buffer.from(raw, "base64").toString("utf8");
  const c = JSON.parse(raw);
  c.private_key = c.private_key.replace(/\\n/g, "\n");
  return c;
}

async function token() {
  if (tok && tok.exp > Date.now() + 60000) return tok.value;
  const c = creds();
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const p = b64u(JSON.stringify({
    iss: c.client_email, aud: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/spreadsheets", iat: now, exp: now + 3600
  }));
  const sig = crypto.createSign("RSA-SHA256").update(h + "." + p).sign(c.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${h}.${p}.${sig}` })
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Google auth failed: " + (j.error_description || j.error));
  tok = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return tok.value;
}

async function api(path, { method = "GET", body } = {}, tries = 0) {
  const t = await token();
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${process.env.SHEET_ID}${path}`, {
    method,
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  if ((r.status === 429 || r.status >= 500) && tries < 3) {
    await new Promise((s) => setTimeout(s, 1500 * (tries + 1)));
    return api(path, { method, body }, tries + 1);
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Sheets ${r.status}: ${j.error?.message || "request failed"}`);
  return j;
}

export const colLetter = (n) => {
  let s = "";
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

// Short read cache keeps us well under Google's per-minute quota.
const cache = new Map();
const TTL = 30000;

export async function readTab(name, { fresh = false } = {}) {
  const c = cache.get(name);
  if (!fresh && c && Date.now() - c.at < TTL) return c;
  const data = await api(`/values/${enc(`'${name}'`)}`);
  const vals = data.values || [];
  const headers = (vals[0] || []).map((h) => String(h).trim());
  const rows = vals.slice(1)
    .map((r, i) => {
      const o = { _row: i + 2 };
      headers.forEach((h, j) => { if (h) o[h] = r[j] === undefined ? "" : r[j]; });
      return o;
    })
    .filter((o) => headers.some((h) => h && o[h] !== ""));
  const out = { at: Date.now(), headers, rows };
  cache.set(name, out);
  return out;
}

// Raw range helpers, used for photos so we never download a whole tab of images.
export async function getValues(a1) {
  const d = await api(`/values/${enc(a1)}`);
  return d.values || [];
}
export async function putValues(a1, values) {
  await api(`/values/${enc(a1)}?valueInputOption=RAW`, { method: "PUT", body: { values } });
}
export async function appendValues(tab, values) {
  const d = await api(`/values/${enc(`'${tab}'`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: "POST", body: { values } });
  cache.delete(tab);
  return d;
}
export const dropCache = (name) => cache.delete(name);

const toRow = (headers, obj, cur = {}) =>
  headers.map((h) => (obj[h] !== undefined ? obj[h] : (cur[h] ?? "")));

export async function appendRows(name, objs) {
  if (!objs.length) return;
  const { headers } = await readTab(name);
  await api(`/values/${enc(`'${name}'`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: { values: objs.map((o) => toRow(headers, o)) } });
  cache.delete(name);
}
export const appendRow = (name, obj) => appendRows(name, [obj]);

export async function batchUpdateRows(name, items) {
  if (!items.length) return;
  const t = await readTab(name);
  const data = items.map(({ row, patch }) => {
    const cur = t.rows.find((r) => r._row === row) || {};
    return { range: `'${name}'!A${row}:${colLetter(t.headers.length)}${row}`, values: [toRow(t.headers, patch, cur)] };
  });
  await api("/values:batchUpdate", { method: "POST", body: { valueInputOption: "RAW", data } });
  cache.delete(name);
}
export const updateRow = (name, row, patch) => batchUpdateRows(name, [{ row, patch }]);

// Replace every data row (used to purge old login codes).
export async function replaceRows(name, objs) {
  const { headers } = await readTab(name, { fresh: true });
  await api(`/values/${enc(`'${name}'!A2:${colLetter(headers.length)}`)}:clear`, { method: "POST", body: {} });
  if (objs.length) {
    await api(`/values/${enc(`'${name}'!A2`)}?valueInputOption=RAW`,
      { method: "PUT", body: { values: objs.map((o) => toRow(headers, o)) } });
  }
  cache.delete(name);
}

export async function ensureTabs(schema) {
  const meta = await api("?fields=sheets.properties(sheetId,title)");
  const have = new Map(meta.sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  const add = Object.keys(schema).filter((n) => !have.has(n));
  if (add.length) {
    const r = await api(":batchUpdate", {
      method: "POST",
      body: { requests: add.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) }
    });
    r.replies.forEach((x, i) => have.set(add[i], x.addSheet.properties.sheetId));
  }
  const report = {};
  for (const [name, headers] of Object.entries(schema)) {
    const got = await api(`/values/${enc(`'${name}'!1:1`)}`);
    const cur = ((got.values && got.values[0]) || []).map((h) => String(h).trim());
    const missing = headers.filter((h) => !cur.includes(h));
    if (missing.length) {
      await api(`/values/${enc(`'${name}'!${colLetter(cur.length + 1)}1`)}?valueInputOption=RAW`,
        { method: "PUT", body: { values: [missing] } });
    }
    report[name] = add.includes(name) ? "created" : missing.length ? `added columns: ${missing.join(", ")}` : "ok";
  }
  for (const [n, id] of have) {
    if (!schema[n]) continue;
    try {
      await api(":batchUpdate", { method: "POST", body: { requests: [{ repeatCell: {
        range: { sheetId: id, startRowIndex: 0, endRowIndex: 1 },
        cell: { userEnteredFormat: { textFormat: { bold: true } } },
        fields: "userEnteredFormat.textFormat.bold" } }] } });
    } catch (e) { /* protected header row: skip bold */ }
  }
  cache.clear();
  return report;
}
